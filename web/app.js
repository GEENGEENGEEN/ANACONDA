(function () {
  "use strict";

  const EXAMPLES = {
    sample: `# Anaconda sample: declarations, assignment, arithmetic, print
x: int = 15
y: int = 4
c: char = 'A'

x = x - 1
x += 2 * (y % 3)
print(x + y * 2)
print(c)
print("x is", x, "and the next char is", char(c + 1))
`,
    hello: `print("Hello, World!")
`,
    demo: `x: int = 15
c: char = 'A'
x += 2 * 3
print("x is", x, "and the next char is", char(c + 1))
`,
    rot13: `# ROT13 detector — score 0 means candidate IS ROT13 of plaintext
shift: int = 13

p0: char = 'H'
p1: char = 'E'
p2: char = 'L'
p3: char = 'L'
p4: char = 'O'

c0: char = 'U'
c1: char = 'R'
c2: char = 'Y'
c3: char = 'Y'
c4: char = 'B'

r0: char = char((p0 - 'A' + shift) % 26 + 'A')
r1: char = char((p1 - 'A' + shift) % 26 + 'A')
r2: char = char((p2 - 'A' + shift) % 26 + 'A')
r3: char = char((p3 - 'A' + shift) % 26 + 'A')
r4: char = char((p4 - 'A' + shift) % 26 + 'A')

print("Plaintext: ", p0, p1, p2, p3, p4)
print("ROT13 of it:", r0, r1, r2, r3, r4)
print("Candidate:  ", c0, c1, c2, c3, c4)

d0: int = (r0 - c0) * (r0 - c0)
d1: int = (r1 - c1) * (r1 - c1)
d2: int = (r2 - c2) * (r2 - c2)
d3: int = (r3 - c3) * (r3 - c3)
d4: int = (r4 - c4) * (r4 - c4)
score: int = d0 + d1 + d2 + d3 + d4
print("Mismatch score (0 = is ROT13):", score)
`,
    cfg: `# Caesar cipher: shift each letter of "CTF" by 3
shift: int = 3
first: char = 'C'
second: char = 'T'
third: char = 'F'

first = char((first - 'A' + shift) % 26 + 'A')
second = char((second - 'A' + shift) % 26 + 'A')
third = char((third - 'A' + shift) % 26 + 'A')
print("Encrypted:", first, second, third)

key: int = 0x41
payload: int = 100
blocks: int = payload // 16
padding: int = 16 - payload % 16
print("Key:", key, "as char:", char(key))
print("Blocks:", blocks, "Padding:", padding)
print("Byte values:", 2 ** 8)
`
  };

  const source = document.getElementById("source");
  const gutter = document.getElementById("gutter");
  const example = document.getElementById("example");
  const runBtn = document.getElementById("runBtn");
  const status = document.getElementById("status");
  const output = document.getElementById("output");
  const symbolsLine = document.getElementById("symbols-line");
  const expandBtn = document.getElementById("expandBtn");
  const docs = document.getElementById("docs");
  const copyBtn = document.getElementById("copyBtn");
  const tokenTableBody = document.querySelector("#tokenTable tbody");
  const symbolTableBody = document.querySelector("#symbolTable tbody");
  const treeView = document.getElementById("treeView");
  const tokenChips = document.getElementById("tokenChips");
  const mipsListing = document.getElementById("mipsListing");
  const hexTableBody = document.querySelector("#hexTable tbody");
  const memTableBody = document.querySelector("#memTable tbody");
  const regTableBody = document.querySelector("#regTable tbody");

  let lastResult = null;
  let activeTab = "mips";

  function syncGutter() {
    const n = Math.max(1, source.value.split("\n").length);
    let text = "";
    for (let i = 1; i <= n; i++) text += i + (i < n ? "\n" : "");
    gutter.textContent = text;
  }

  function loadExample(key) {
    source.value = EXAMPLES[key] || EXAMPLES.sample;
    syncGutter();
    run();
  }

  function formatSymValue(s) {
    if (!s.hasValue) return "(no value)";
    if (s.type === "char") {
      if (s.value >= 32 && s.value < 127)
        return `'${String.fromCharCode(s.value)}' (ASCII ${s.value})`;
      return `(ASCII ${s.value})`;
    }
    return String(s.value);
  }

  function renderTokens(result) {
    tokenTableBody.innerHTML = "";
    tokenChips.innerHTML = "";
    const rows = result.tokens || [];
    rows.forEach((row) => {
      if (row.token !== "NEWLINE" && row.token !== "LEX_ERROR" && row.value !== undefined) {
        const chip = document.createElement("span");
        chip.className = "chip";
        chip.textContent = row.value || row.token;
        tokenChips.appendChild(chip);
      }
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${row.line}</td><td class="tok">${escapeHtml(row.token)}</td><td class="val">${escapeHtml(row.value || "")}</td>`;
      tokenTableBody.appendChild(tr);
    });
  }

  function renderTree(result) {
    treeView.textContent = result.tree || "(no tree — stopped before parse completed)";
  }

  function renderSymbols(result) {
    symbolTableBody.innerHTML = "";
    const syms = result.symbols || [];
    if (!syms.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="4">(no variables)</td>`;
      symbolTableBody.appendChild(tr);
      return;
    }
    syms.forEach((s) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td class="name">${escapeHtml(s.name)}</td><td>${escapeHtml(s.type)}</td><td>line ${s.declLine}</td><td class="val">${escapeHtml(formatSymValue(s))}</td>`;
      symbolTableBody.appendChild(tr);
    });
  }

  function renderMips(result) {
    const m = result.mips;
    if (!m) {
      mipsListing.textContent = "(no MIPS64 — fix errors first)";
      hexTableBody.innerHTML = "";
      memTableBody.innerHTML = "";
      regTableBody.innerHTML = "";
      return;
    }
    mipsListing.textContent = m.listing;
    hexTableBody.innerHTML = "";
    (m.instructions || []).forEach((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${row.pc}</td><td class="asm">${escapeHtml(row.asm)}</td><td class="bits">${escapeHtml(row.bits)}</td><td class="hex">${escapeHtml(row.hex)}</td>`;
      hexTableBody.appendChild(tr);
    });
    memTableBody.innerHTML = "";
    (m.memory || []).forEach((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${row.addr}</td><td class="hex">${escapeHtml(row.representation)}</td><td class="val">${escapeHtml(row.what)}</td>`;
      memTableBody.appendChild(tr);
    });
    regTableBody.innerHTML = "";
    (m.registers || []).forEach((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${row.index}</td><td class="name">${escapeHtml(row.name)}</td><td>${escapeHtml(row.kind)}</td><td class="tok">${escapeHtml(row.register)}</td>`;
      regTableBody.appendChild(tr);
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setTab(name) {
    activeTab = name;
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.setAttribute("aria-selected", btn.dataset.tab === name ? "true" : "false");
    });
    ["mips", "hex", "tokens", "tree", "symbols"].forEach((id) => {
      document.getElementById("panel-" + id).classList.toggle("hidden", name !== id);
    });
  }

  function copyActive() {
    if (!lastResult) return;
    let text = "";
    if (activeTab === "mips") {
      text = (lastResult.mips && lastResult.mips.listing) || "";
    } else if (activeTab === "hex") {
      text = ((lastResult.mips && lastResult.mips.instructions) || [])
        .map((r) => `${r.pc}\t${r.asm}\t${r.bits}\t${r.hex}`)
        .join("\n");
    } else if (activeTab === "tokens") {
      text = (lastResult.tokens || [])
        .map((r) => `${r.line}\t${r.token}\t${r.value || ""}`)
        .join("\n");
    } else if (activeTab === "tree") {
      text = lastResult.tree || "";
    } else {
      text = (lastResult.symbols || [])
        .map((s) => `${s.name}\t${s.type}\tline ${s.declLine}\t${formatSymValue(s)}`)
        .join("\n");
    }
    navigator.clipboard.writeText(text).then(() => {
      copyBtn.textContent = "Copied";
      setTimeout(() => { copyBtn.textContent = "Copy"; }, 900);
    }).catch(() => {});
  }

  function run() {
    const result = Anaconda.run(source.value);
    lastResult = result;

    renderTokens(result);
    renderTree(result);
    renderSymbols(result);
    renderMips(result);

    if (result.errors && result.errors.length) {
      status.textContent = result.ok
        ? "Finished with runtime error."
        : `Stopped at phase ${result.phase}.`;
      status.classList.add("err");
      output.innerHTML = result.errors.map((e) => `<span class="err">${escapeHtml(e)}</span>`).join("\n");
      if (result.output && result.output.length) {
        output.innerHTML = escapeHtml(result.output.join("\n")) + "\n" + output.innerHTML;
      }
    } else {
      status.classList.remove("err");
      const n = result.mips ? result.mips.count : 0;
      status.textContent = n
        ? `${n} instructions transformed.`
        : `${result.tokenCount} tokens · phases 1–4 ok.`;
      output.textContent = (result.output || []).join("\n");
    }

    if (result.symbols && result.symbols.length && result.phase >= 3) {
      symbolsLine.textContent = result.symbols
        .map((s) => `${s.name} = ${s.hasValue ? (s.type === "char" && s.value >= 32 && s.value < 127 ? String.fromCharCode(s.value) : s.value) : "?"}`)
        .join("  ");
    } else {
      symbolsLine.textContent = "";
    }
  }

  expandBtn.addEventListener("click", () => {
    const open = docs.classList.toggle("open");
    expandBtn.setAttribute("aria-expanded", open ? "true" : "false");
    expandBtn.textContent = open ? "Collapse" : "Expand";
  });

  example.addEventListener("change", () => loadExample(example.value));
  source.addEventListener("input", syncGutter);
  source.addEventListener("scroll", () => { gutter.scrollTop = source.scrollTop; });
  runBtn.addEventListener("click", run);
  copyBtn.addEventListener("click", copyActive);
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => setTab(btn.dataset.tab));
  });

  source.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      run();
    }
  });

  loadExample("sample");
})();
