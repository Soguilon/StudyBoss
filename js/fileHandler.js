/* ==========================================================
   fileHandler.js
   Handles reading uploaded files and extracting raw text.
   Supports: TXT (native), PDF (pdf.js via CDN), DOCX (mammoth.js via CDN)
   No AI is used here — only file parsing.
   ========================================================== */

const FileHandler = (function () {
  const SUPPORTED_EXTENSIONS = ["txt", "pdf", "docx"];

  function getExtension(filename) {
    const parts = filename.split(".");
    return parts.length > 1 ? parts.pop().toLowerCase() : "";
  }

  function isSupported(filename) {
    return SUPPORTED_EXTENSIONS.includes(getExtension(filename));
  }

  // Reads a plain text file using FileReader.
  function readTxt(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error("Could not read TXT file."));
      reader.readAsText(file);
    });
  }

  // Reads a PDF file using pdf.js and concatenates text from every page.
  function readPdf(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedArray = new Uint8Array(e.target.result);
          if (typeof pdfjsLib === "undefined") {
            reject(new Error("PDF reader library failed to load."));
            return;
          }
          const pdf = await pdfjsLib.getDocument({ data: typedArray }).promise;
          let fullText = "";
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const pageText = content.items.map((item) => item.str).join(" ");
            fullText += pageText + "\n";
          }
          resolve(fullText);
        } catch (err) {
          reject(new Error("Could not read PDF file. It may be scanned or corrupted."));
        }
      };
      reader.onerror = () => reject(new Error("Could not read PDF file."));
      reader.readAsArrayBuffer(file);
    });
  }

  // Reads a DOCX file using mammoth.js and extracts raw text.
  function readDocx(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          if (typeof mammoth === "undefined") {
            reject(new Error("DOCX reader library failed to load."));
            return;
          }
          const result = await mammoth.extractRawText({ arrayBuffer: e.target.result });
          resolve(result.value);
        } catch (err) {
          reject(new Error("Could not read DOCX file. It may be corrupted."));
        }
      };
      reader.onerror = () => reject(new Error("Could not read DOCX file."));
      reader.readAsArrayBuffer(file);
    });
  }

  // Main entry point: extracts text from a File object based on its extension.
  async function extractText(file) {
    if (!file) {
      throw new Error("NO FILE SELECTED");
    }

    const ext = getExtension(file.name);

    if (!isSupported(file.name)) {
      throw new Error("UNSUPPORTED FILE TYPE");
    }

    if (file.size === 0) {
      throw new Error("NO READABLE TEXT FOUND");
    }

    let text = "";
    if (ext === "txt") {
      text = await readTxt(file);
    } else if (ext === "pdf") {
      text = await readPdf(file);
    } else if (ext === "docx") {
      text = await readDocx(file);
    }

    text = (text || "").trim();

    if (text.length === 0) {
      throw new Error("NO READABLE TEXT FOUND");
    }

    return text;
  }

  return {
    isSupported,
    extractText,
    getExtension
  };
})();
