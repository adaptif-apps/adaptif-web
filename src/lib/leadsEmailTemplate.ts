export interface OutreachSignatureData {
  name?: string;
  website?: string;
  role?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  xUrl?: string;
  behanceUrl?: string;
}

export interface OutreachEmailParams {
  bodyHtml: string;
  subject?: string;
  recipientName?: string;
  company?: string;
  signal?: string;
  logoUrl?: string;
  assetBaseUrl?: string;
  useCid?: boolean;
  useNameCid?: boolean;
  nameDisplayWidth?: number;
  ctaLabel?: string;
  ctaUrl?: string;
  senderName?: string;
  senderRole?: string;
  senderEmail?: string;
  signature?: OutreachSignatureData;
}

export function escapeEmailHtml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Converts plain-text message bodies (with \n\n paragraphs) into clean <p> HTML.
 */
export function plainTextToRichHtml(text: string): string {
  const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return "<p></p>";
  return normalized
    .split(/\n{2,}/)
    .map((block) => {
      const safe = escapeEmailHtml(block.trim()).replace(/\n/g, "<br>");
      return `<p>${safe}</p>`;
    })
    .join("");
}

/**
 * Extracts readable plain text from rich HTML for text fallbacks & clipboard copy.
 */
export function richHtmlToPlainText(html: string): string {
  const raw = String(html || "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h1|h2|h3|blockquote)\s*>/gi, "\n\n")
    .replace(/<\s*li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "");

  return raw
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Sanitizes user-authored rich HTML and applies email-client-safe inline styles.
 */
export function formatRichBodyForEmail(html: string): string {
  let clean = String(html || "").trim();
  if (!clean) return "";

  // Strip dangerous tags and event handlers
  clean = clean
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button)[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");

  // Normalize block & inline elements with email-safe inline styles for the dark-blue card
  clean = clean
    .replace(/<div(\s[^>]*)?>/gi, '<p style="margin:0 0 14px;color:#e2e8f0;font-size:15px;line-height:1.65;">')
    .replace(/<\/div>/gi, "</p>")
    .replace(/<p(\s[^>]*)?>/gi, '<p style="margin:0 0 14px;color:#e2e8f0;font-size:15px;line-height:1.65;">')
    .replace(/<ul(\s[^>]*)?>/gi, '<ul style="margin:0 0 16px;padding-left:20px;color:#e2e8f0;font-size:15px;line-height:1.65;">')
    .replace(/<ol(\s[^>]*)?>/gi, '<ol style="margin:0 0 16px;padding-left:20px;color:#e2e8f0;font-size:15px;line-height:1.65;">')
    .replace(/<li(\s[^>]*)?>/gi, '<li style="margin:0 0 6px;color:#e2e8f0;">')
    .replace(/<(b|strong)(\s[^>]*)?>/gi, '<strong style="color:#ffffff;font-weight:700;">')
    .replace(/<\/(b|strong)>/gi, "</strong>")
    .replace(/<a\s+([^>]*href\s*=\s*("[^"]*"|'[^']*')[^>]*)>/gi, (_m, attrs) => {
      const hrefMatch = attrs.match(/href\s*=\s*("[^"]*"|'[^']*')/i);
      const href = hrefMatch ? hrefMatch[1] : '"#"';
      return `<a href=${href} target="_blank" rel="noopener noreferrer" style="color:#48C8FF;text-decoration:underline;font-weight:500;">`;
    });

  return clean;
}

/**
 * Builds the complete, branded Adaptif HTML email used by both Resend and the live Inbox Preview.
 */
export function buildOutreachEmailHtml(params: OutreachEmailParams): string {
  const assetBase = (params.assetBaseUrl || "https://adaptif-lab.com").replace(/\/+$/, "");
  const logoUrl = params.useCid ? "cid:adaptif-logo" : (params.logoUrl || `${assetBase}/email/adaptif-logo.png`);
  const iconIgSrc = params.useCid ? "cid:adaptif-icon-ig" : `${assetBase}/email/icon-ig.png`;
  const iconFbSrc = params.useCid ? "cid:adaptif-icon-fb" : `${assetBase}/email/icon-fb.png`;
  const iconXSrc = params.useCid ? "cid:adaptif-icon-x" : `${assetBase}/email/icon-x.png`;
  const iconBeSrc = params.useCid ? "cid:adaptif-icon-be" : `${assetBase}/email/icon-be.png`;
  const signalText = (params.signal || "").trim();
  const bodyHtml = formatRichBodyForEmail(params.bodyHtml);
  const ctaLabel = (params.ctaLabel || "").trim();
  const ctaUrl = (params.ctaUrl || "").trim();
  const sig = params.signature || {};
  const senderName = (sig.name || params.senderName || "Valentina Lugo").trim();
  const nameParts = senderName.split(/\s+/);
  const senderFirst = nameParts[0] || "Valentina";
  const senderLast = nameParts.slice(1).join(" ") || "";
  const senderRole = (sig.role || params.senderRole || "CEO").trim();
  const senderWebsite = (sig.website || "adaptif-lab.com").trim().replace(/^https?:\/\//i, "");
  const igUrl = (sig.instagramUrl || "https://www.instagram.com/adaptif.lab/").trim();
  const fbUrl = (sig.facebookUrl || "https://www.facebook.com/adaptif.lab/").trim();
  const xUrl = (sig.xUrl || "https://x.com/adaptif_lab").trim();
  const beUrl = (sig.behanceUrl || "https://www.behance.net/adaptif-lab").trim();

  const signalBadge = signalText
    ? `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:rgba(72,200,255,0.12);border:1px solid rgba(72,200,255,0.32);color:#48C8FF;font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;white-space:nowrap;">${escapeEmailHtml(signalText)}</span>`
    : "";

  const ctaBlock =
    ctaLabel && ctaUrl
      ? `
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px;">
          <tr>
            <td align="left">
              <a href="${escapeEmailHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#48C8FF;color:#02050e;font-weight:700;font-size:14px;line-height:1;text-decoration:none;padding:13px 24px;border-radius:999px;letter-spacing:0.01em;">
                ${escapeEmailHtml(ctaLabel)} &rarr;
              </a>
            </td>
          </tr>
        </table>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeEmailHtml(params.subject || "Adaptif")}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet" />
  <style>
    @media only screen and (max-width: 440px) {
      .adaptif-sig-left { padding: 14px 10px !important; width: 40% !important; }
      .adaptif-sig-right { padding: 14px 12px 14px 14px !important; width: 60% !important; }
      .adaptif-sig-logo { width: 96px !important; }
      .adaptif-sig-name { font-size: 21px !important; white-space: normal !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="padding:12px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#04091a;border:1px solid rgba(72,200,255,0.24);border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:22px 26px 16px;border-bottom:1px solid rgba(255,255,255,0.07);">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <img src="${escapeEmailHtml(logoUrl)}" alt="Adaptif" width="94" style="display:block;border:0;outline:none;text-decoration:none;width:94px;height:auto;" />
                  </td>
                  <td align="right" valign="middle">
                    ${signalBadge}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 26px 8px;">
              ${bodyHtml || '<p style="margin:0 0 14px;color:#64748b;font-size:15px;">Write your message here...</p>'}
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 22px 24px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-radius:16px;border:1px solid rgba(72,200,255,0.58);background-color:#091e33;background-image:radial-gradient(circle at 22% 28%, rgba(72,200,255,0.16) 0%, transparent 48%), radial-gradient(circle at 78% 22%, rgba(72,200,255,0.12) 0%, transparent 42%), radial-gradient(1px 1px at 14% 22%, rgba(255,255,255,0.45) 50%, transparent 100%), radial-gradient(1px 1px at 38% 72%, rgba(255,255,255,0.35) 50%, transparent 100%), radial-gradient(1px 1px at 66% 64%, rgba(255,255,255,0.35) 50%, transparent 100%), radial-gradient(1px 1px at 86% 36%, rgba(255,255,255,0.45) 50%, transparent 100%), linear-gradient(135deg, #0b233b 0%, #07192c 55%, #0c2238 100%);box-shadow:0 0 18px rgba(72,200,255,0.22), inset 0 1px 0 rgba(255,255,255,0.08);">
                <tr>
                  <td class="adaptif-sig-left" width="44%" align="center" valign="middle" style="padding:18px 14px;">
                    <img class="adaptif-sig-logo" src="${escapeEmailHtml(logoUrl)}" alt="Adaptif" width="136" style="display:block;margin:0 auto;border:0;outline:none;text-decoration:none;width:136px;max-width:100%;height:auto;" />
                  </td>
                  <td class="adaptif-sig-right" width="56%" align="left" valign="middle" style="padding:16px 18px 16px 20px;border-left:1.5px dotted rgba(72,200,255,0.75);">
                    ${
                      params.useNameCid
                        ? `<p style="margin:0 0 4px;"><img src="cid:adaptif-sig-name" alt="${escapeEmailHtml(senderName)}" width="${params.nameDisplayWidth || 155}" style="display:block;border:0;outline:none;width:${params.nameDisplayWidth || 155}px;max-width:100%;height:auto;" /></p>`
                        : `<p class="adaptif-sig-name" style="margin:0 0 4px;font-family:'Instrument Serif',Georgia,'Times New Roman',serif;font-size:27px;line-height:1.08;font-weight:400;letter-spacing:-0.01em;white-space:nowrap;">
                      <span style="color:#48C8FF;font-style:italic;text-shadow:0 0 14px rgba(72,200,255,0.45);">${escapeEmailHtml(senderFirst)}</span>${senderLast ? ` <span style="color:#f8fafc;">${escapeEmailHtml(senderLast)}</span>` : ""}
                    </p>`
                    }
                    <p style="margin:0 0 2px;font-size:13px;line-height:1.35;">
                      <a href="https://${escapeEmailHtml(senderWebsite)}" target="_blank" rel="noopener noreferrer" style="color:#cbd5e1;text-decoration:none;">${escapeEmailHtml(senderWebsite)}</a>
                    </p>
                    <p style="margin:0 0 10px;font-size:13px;line-height:1.35;font-weight:700;color:#ffffff;letter-spacing:0.02em;">
                      ${escapeEmailHtml(senderRole)}
                    </p>
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="padding-right:12px;">
                          <a href="${escapeEmailHtml(igUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram" style="color:#ffffff;text-decoration:none;display:inline-block;">
                            <img src="${escapeEmailHtml(iconIgSrc)}" alt="Instagram" width="15" height="15" style="display:block;border:0;width:15px;height:15px;" />
                          </a>
                        </td>
                        <td style="padding-right:12px;">
                          <a href="${escapeEmailHtml(fbUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook" style="color:#ffffff;text-decoration:none;display:inline-block;">
                            <img src="${escapeEmailHtml(iconFbSrc)}" alt="Facebook" width="15" height="15" style="display:block;border:0;width:15px;height:15px;" />
                          </a>
                        </td>
                        <td style="padding-right:12px;">
                          <a href="${escapeEmailHtml(xUrl)}" target="_blank" rel="noopener noreferrer" aria-label="X" style="color:#ffffff;text-decoration:none;display:inline-block;">
                            <img src="${escapeEmailHtml(iconXSrc)}" alt="X" width="15" height="15" style="display:block;border:0;width:15px;height:15px;" />
                          </a>
                        </td>
                        <td>
                          <a href="${escapeEmailHtml(beUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Behance" style="color:#ffffff;text-decoration:none;display:inline-block;">
                            <img src="${escapeEmailHtml(iconBeSrc)}" alt="Behance" width="19" height="15" style="display:block;border:0;width:19px;height:15px;" />
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
