export interface ParsedCsvLeadRow {
  name: string;
  role: string;
  company: string;
  domain: string;
  email: string;
  phone: string;
  location: string;
  employees: number;
}

/**
 * Parses CSV text into normalized lead rows for `/api/leads/import`.
 */
export function parseCsvText(text: string): ParsedCsvLeadRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const idx = (names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));
  const nameI = idx(["name", "full name", "contact"]);
  const roleI = idx(["role", "title", "position"]);
  const companyI = idx(["company", "organization", "account"]);
  const domainI = idx(["domain", "website", "url"]);
  const emailI = idx(["email", "mail"]);
  const phoneI = idx(["phone", "whatsapp", "mobile"]);
  const locI = idx(["location", "city", "country"]);
  const sizeI = idx(["size", "employees", "headcount"]);

  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    return {
      name: nameI >= 0 ? cols[nameI] || "" : cols[0] || "",
      role: roleI >= 0 ? cols[roleI] || "" : "",
      company: companyI >= 0 ? cols[companyI] || "" : cols[1] || "",
      domain: domainI >= 0 ? cols[domainI] || "" : "",
      email: emailI >= 0 ? cols[emailI] || "" : "",
      phone: phoneI >= 0 ? cols[phoneI] || "" : "",
      location: locI >= 0 ? cols[locI] || "" : "",
      employees: sizeI >= 0 ? Number(cols[sizeI]) || 20 : 20,
    };
  });
}

/**
 * Wires up file-input selection, drag-and-drop on `.adaptif-dropzone`,
 * and CSV import submission for `#csv-modal-backdrop`.
 */
export function initCsvImportController(): void {
  const fileInput = document.getElementById("csv-file-input") as HTMLInputElement | null;
  const dropzone = document.querySelector("#csv-modal-backdrop .adaptif-dropzone");
  const fileNameLabel = document.getElementById("csv-file-name");
  const statusEl = document.getElementById("csv-import-status");
  const importBtn = document.getElementById("queue-csv-import-btn");
  let selectedCsvFile: File | null = null;

  function setSelectedFile(file: File | null): void {
    selectedCsvFile = file;
    if (file && fileNameLabel) {
      fileNameLabel.textContent = `Selected: ${file.name}`;
    }
    if (file && statusEl) {
      statusEl.hidden = true;
    }
  }

  fileInput?.addEventListener("change", (e) => {
    const target = e.target as HTMLInputElement | null;
    setSelectedFile(target?.files?.[0] || null);
  });

  if (dropzone) {
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      const dt = (e as DragEvent).dataTransfer;
      const dropped = dt?.files?.[0] || null;
      if (!dropped) return;
      if (!dropped.name.toLowerCase().endsWith(".csv")) {
        if (statusEl) {
          statusEl.textContent = "Please drop a valid .csv file";
          statusEl.hidden = false;
        }
        return;
      }
      setSelectedFile(dropped);
    });
  }

  importBtn?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    if (!selectedCsvFile) {
      if (statusEl) {
        statusEl.textContent = "Please choose a .csv file first";
        statusEl.hidden = false;
      }
      return;
    }
    if (btn instanceof HTMLButtonElement) btn.disabled = true;
    if (statusEl) {
      statusEl.textContent = "Importing & auto-scraping domains...";
      statusEl.hidden = false;
    }
    try {
      const text = await selectedCsvFile.text();
      const parsed = parseCsvText(text).filter((r) => r.name && r.company);
      const res = await fetch("/api/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leads: parsed, autoScrape: true }),
      });
      const data = await res.json();
      if (res.ok) {
        if (statusEl) {
          const scrapedTxt = data.scraped > 0 ? ` (${data.scraped} auto-scraped)` : "";
          statusEl.textContent = `Imported ${data.inserted} leads${scrapedTxt}`;
          statusEl.hidden = false;
        }
        setTimeout(() => window.location.reload(), 650);
      } else if (statusEl) {
        statusEl.textContent = data?.error || "Import failed";
        statusEl.hidden = false;
      }
    } catch (err) {
      console.error("CSV import failed:", err);
      if (statusEl) {
        statusEl.textContent = "Network error importing CSV";
        statusEl.hidden = false;
      }
    } finally {
      if (btn instanceof HTMLButtonElement) btn.disabled = false;
    }
  });
}
