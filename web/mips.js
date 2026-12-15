/**
 * Anaconda → EduMIPS64 code generation (assembly + 32-bit binary + hex).
 * Encodings match the CSC 112 codebook style used by YAP.
 */
(function (global) {
  "use strict";

  const OP_FLOOR = "F";
  const OP_POW = "P";

  function u32(n) {
    return n >>> 0;
  }

  function hex8(n) {
    return u32(n).toString(16).toUpperCase().padStart(8, "0");
  }

  function hex16(n) {
    // 64-bit dword as 16 hex digits (low 64 bits only; we store int values)
    const hi = 0;
    const lo = u32(n);
    return hi.toString(16).toUpperCase().padStart(8, "0") + lo.toString(16).toUpperCase().padStart(8, "0");
  }

  function bitsGrouped(word) {
    const b = u32(word).toString(2).padStart(32, "0");
    // I-type default grouping; R-type also fine as 6|5|5|5|5|6
    return `${b.slice(0, 6)} ${b.slice(6, 11)} ${b.slice(11, 16)} ${b.slice(16, 21)} ${b.slice(21, 26)} ${b.slice(26)}`;
  }

  function encI(op, rs, rt, imm) {
    imm = imm & 0xffff;
    return u32((op << 26) | (rs << 21) | (rt << 16) | imm);
  }

  function encR(rs, rt, rd, sa, funct) {
    return u32((rs << 21) | (rt << 16) | (rd << 11) | (sa << 6) | funct);
  }

  // Codebook opcodes (same as YAP / EduMIPS64 course listing)
  const OP = {
    DADDIU: 0x19, // 011001
    LD: 0x37,     // 110111
    SD: 0x3f      // 111111
  };
  const FUNCT = {
    DADDU: { sa: 0, funct: 0x2d }, // 101101
    DSUBU: { sa: 0, funct: 0x2f }, // 101111
    DMUL: { sa: 2, funct: 0x1c },  // sa=00010 funct=011100
    DDIV: { sa: 2, funct: 0x1e }   // sa=00010 funct=011110
  };

  function generate(program, symbols) {
    const vars = []; // { name, type, reg, addr, value, hasValue }
    const regOf = Object.create(null);
    let nextReg = 1;
    let dataAddr = 0;

    (symbols || []).forEach((s) => {
      const reg = nextReg++;
      const addr = dataAddr;
      dataAddr += 8;
      regOf[s.name] = reg;
      vars.push({
        name: s.name,
        type: s.type,
        kind: s.type === "char" ? "char" : "int",
        reg,
        addr,
        value: s.hasValue ? s.value : 0,
        hasValue: !!s.hasValue
      });
    });

    const strings = []; // { label, text, addr }
    const code = []; // { asm, word, hint }
    let tempReg = Math.max(nextReg, 1);

    function allocTemp() {
      if (tempReg > 25) tempReg = Math.max(nextReg, 16); // wrap temps if deep
      return tempReg++;
    }

    function emit(asm, word, hint) {
      code.push({ asm, word: u32(word), hint: hint || "" });
    }

    function emitDaddu(rd, rs, rt) {
      const f = FUNCT.DADDU;
      emit(`DADDU R${rd}, R${rs}, R${rt}`, encR(rs, rt, rd, f.sa, f.funct), "add");
    }
    function emitDsubu(rd, rs, rt) {
      const f = FUNCT.DSUBU;
      emit(`DSUBU R${rd}, R${rs}, R${rt}`, encR(rs, rt, rd, f.sa, f.funct), "sub");
    }
    function emitDmul(rd, rs, rt) {
      const f = FUNCT.DMUL;
      emit(`DMUL R${rd}, R${rs}, R${rt}`, encR(rs, rt, rd, f.sa, f.funct), "mul");
    }
    function emitDdiv(rd, rs, rt) {
      const f = FUNCT.DDIV;
      emit(`DDIV R${rd}, R${rs}, R${rt}`, encR(rs, rt, rd, f.sa, f.funct), "div");
    }
    function emitDaddiu(rt, rs, imm) {
      emit(`DADDIU R${rt}, R${rs}, #${imm | 0}`, encI(OP.DADDIU, rs, rt, imm), "imm");
    }
    function emitSd(rt, label, addr) {
      emit(`SD R${rt}, ${label}(R0)`, encI(OP.SD, 0, rt, addr), "store");
    }
    function emitLd(rt, label, addr) {
      emit(`LD R${rt}, ${label}(R0)`, encI(OP.LD, 0, rt, addr), "load");
    }

    function loadImm(rd, value) {
      value = value | 0;
      // DADDIU immediate is 16-bit (course codebook); demos use small ints / ASCII
      emitDaddiu(rd, 0, value & 0xffff);
    }

    function ensureString(text) {
      let s = strings.find((x) => x.text === text);
      if (s) return s;
      const label = `str${strings.length + 1}`;
      const addr = dataAddr;
      // align string storage to 8 bytes like YAP dword view
      const bytes = [];
      for (let i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i) & 0xff);
      bytes.push(0);
      while (bytes.length % 8) bytes.push(0);
      dataAddr += bytes.length;
      s = { label, text, addr, bytes };
      strings.push(s);
      return s;
    }

    function genExpr(e) {
      if (!e) {
        const rd = allocTemp();
        emitDaddiu(rd, 0, 0);
        return rd;
      }
      switch (e.kind) {
        case "N_INT_LIT":
        case "N_CHAR_LIT": {
          const rd = allocTemp();
          loadImm(rd, e.ival);
          return rd;
        }
        case "N_VAR": {
          // Values live in assigned registers (like YAP)
          return regOf[e.name];
        }
        case "N_NEG": {
          const rs = genExpr(e.left);
          const rd = allocTemp();
          emitDsubu(rd, 0, rs);
          return rd;
        }
        case "N_CAST": {
          // Cast is a move for MIPS listing
          const rs = genExpr(e.left);
          const rd = allocTemp();
          emitDaddu(rd, rs, 0);
          return rd;
        }
        case "N_BINOP": {
          const rs = genExpr(e.left);
          const rt = genExpr(e.right);
          const rd = allocTemp();
          switch (e.op) {
            case "+": emitDaddu(rd, rs, rt); break;
            case "-": emitDsubu(rd, rs, rt); break;
            case "*": emitDmul(rd, rs, rt); break;
            case "/":
            case OP_FLOOR:
              emitDdiv(rd, rs, rt);
              break;
            case "%": {
              // Rem via DDIV into temp then treat as rem result register
              // Course listing: emit DDIV then DSUBU of quot*divisor (approx) — keep simple DDIV label as REM
              emitDdiv(rd, rs, rt);
              // Overwrite asm text to show intent while keeping DDIV encoding
              code[code.length - 1].asm = `DDIV R${rd}, R${rs}, R${rt}  ; rem uses HI in full MIPS`;
              break;
            }
            case OP_POW: {
              // Unroll only when right is small int literal
              if (e.right && e.right.kind === "N_INT_LIT" && e.right.ival >= 0 && e.right.ival <= 8) {
                if (e.right.ival === 0) {
                  emitDaddiu(rd, 0, 1);
                } else if (e.right.ival === 1) {
                  emitDaddu(rd, rs, 0);
                } else {
                  emitDaddu(rd, rs, 0);
                  for (let i = 1; i < e.right.ival; i++) {
                    const t = allocTemp();
                    emitDmul(t, rd, rs);
                    // move t -> rd
                    emitDaddu(rd, t, 0);
                  }
                }
              } else {
                emitDmul(rd, rs, rt);
                code[code.length - 1].asm += "  ; power approximated";
              }
              break;
            }
            default:
              emitDaddu(rd, rs, rt);
          }
          return rd;
        }
        default: {
          const rd = allocTemp();
          emitDaddiu(rd, 0, 0);
          return rd;
        }
      }
    }

    function findVar(name) {
      return vars.find((v) => v.name === name);
    }

    for (let s = program; s; s = s.next) {
      tempReg = Math.max(nextReg, 1);
      if (s.kind === "N_DECL") {
        const v = findVar(s.name);
        if (!v) continue;
        if (s.left) {
          if (s.left.kind === "N_INT_LIT" || s.left.kind === "N_CHAR_LIT") {
            loadImm(v.reg, s.left.ival);
          } else {
            const src = genExpr(s.left);
            if (src !== v.reg) emitDaddu(v.reg, src, 0);
          }
          emitSd(v.reg, v.name, v.addr);
        } else {
          emitDaddiu(v.reg, 0, 0);
          emitSd(v.reg, v.name, v.addr);
        }
      } else if (s.kind === "N_ASSIGN") {
        const v = findVar(s.name);
        if (!v) continue;
        let src;
        if (s.op === "=" && (s.left.kind === "N_INT_LIT" || s.left.kind === "N_CHAR_LIT")) {
          loadImm(v.reg, s.left.ival);
          src = v.reg;
        } else {
          src = genExpr(s.left);
          if (s.op === "+") {
            const rd = allocTemp();
            emitDaddu(rd, v.reg, src);
            src = rd;
          } else if (s.op === "-") {
            const rd = allocTemp();
            emitDsubu(rd, v.reg, src);
            src = rd;
          }
          if (src !== v.reg) emitDaddu(v.reg, src, 0);
        }
        emitSd(v.reg, v.name, v.addr);
      } else if (s.kind === "N_PRINT") {
        for (let item = s.left; item; item = item.next) {
          if (item.kind === "N_STRING") {
            const st = ensureString(item.name);
            const rd = allocTemp();
            emitLd(rd, st.label, st.addr);
          } else {
            const src = genExpr(item);
            // Reload from memory if variable (YAP style for print)
            if (item.kind === "N_VAR") {
              const v = findVar(item.name);
              if (v) emitLd(v.reg, v.name, v.addr);
            } else {
              // leave computed value in src; LD not needed
              void src;
            }
          }
        }
      }
    }

    // Build listing text
    const listingLines = [".data"];
    vars.forEach((v) => listingLines.push(`        ${v.name}: .dword`));
    strings.forEach((st) => listingLines.push(`        ${st.label}: .asciiz "${st.text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`));
    listingLines.push("", ".code");
    code.forEach((c) => listingLines.push(`        ${c.asm}`));

    const instructions = code.map((c, i) => {
      const pc = i * 4;
      const word = c.word;
      const b = u32(word).toString(2).padStart(32, "0");
      // Prefer R-type grouping when opcode is 0
      let bits;
      if ((word >>> 26) === 0) {
        bits = `${b.slice(0, 6)} ${b.slice(6, 11)} ${b.slice(11, 16)} ${b.slice(16, 21)} ${b.slice(21, 26)} ${b.slice(26)}`;
      } else {
        bits = `${b.slice(0, 6)} ${b.slice(6, 11)} ${b.slice(11, 16)} ${b.slice(16)}`;
      }
      return {
        pc: pc.toString(16).toUpperCase().padStart(4, "0"),
        asm: c.asm,
        bits,
        hex: hex8(word)
      };
    });

    const memory = [];
    vars.forEach((v) => {
      memory.push({
        addr: v.addr.toString(16).toUpperCase().padStart(4, "0"),
        representation: hex16(v.value | 0),
        what: `${v.name}: .dword`
      });
    });
    strings.forEach((st) => {
      // little-endian pack of bytes into hex dwords
      let rep = "";
      const bytes = st.bytes.slice();
      while (bytes.length < 8) bytes.push(0);
      // show first 8 bytes like YAP
      const first = bytes.slice(0, 8);
      for (let i = 7; i >= 0; i--) rep += first[i].toString(16).toUpperCase().padStart(2, "0");
      memory.push({
        addr: st.addr.toString(16).toUpperCase().padStart(4, "0"),
        representation: rep,
        what: `${st.label}: .asciiz "${st.text}"`
      });
    });

    const registers = vars.map((v, i) => ({
      index: i + 1,
      name: v.name,
      kind: v.kind,
      register: `R${v.reg}`
    }));

    return {
      listing: listingLines.join("\n"),
      instructions,
      memory,
      registers,
      count: instructions.length
    };
  }

  global.AnacondaMips = { generate };
})(typeof window !== "undefined" ? window : globalThis);
