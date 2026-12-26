/** The website's article styles, for the preview. Keep in step with website/src/components/site/published-page.module.css. */
export const SITE_CSS = `
:root{--ink:#1c1730;--line:#e6e0d4;--accent:#3526c9;--card:#fffdf8;--bg:#f6f3ec;--fill:linear-gradient(135deg,#a020f0 0%,#6a2be0 50%,#1e0fbf 100%)}
:root[data-look=dark]{--ink:#f3f1ff;--line:rgba(244,240,232,.14);--accent:#c4b6ff;--card:#12162c;--bg:#070916;--fill:linear-gradient(135deg,#b44bf5 0%,#7c4bea 50%,#4b39e8 100%)}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"DM Sans",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:768px;margin:0 auto;padding:56px 20px}
main>h1{font:400 clamp(36px,8vw,60px)/1.08 Newsreader,Georgia,serif;letter-spacing:-.025em;margin:0;text-wrap:balance;overflow-wrap:break-word}
.meta{margin:16px 0 0;font-size:15px;opacity:.65}
.lede{margin:20px 0 0;font-size:18px;line-height:1.625;opacity:.7}
.cover{display:block;width:100%;height:auto;border-radius:20px;margin:36px 0 0}
.apply{margin-top:32px}
.body{margin-top:40px;font-size:17px;line-height:1.7;overflow-wrap:break-word}
.body>*+*{margin-top:1.1em}
.body p,.body ul,.body ol,.body figure,.body blockquote,.body pre,.body h1,.body h2,.body h3,.body h4{margin-bottom:0}
.body>:first-child{margin-top:0}
.body h1,.body h2{font:500 30px/1.2 Newsreader,Georgia,serif;letter-spacing:-.015em;margin-top:1.5em}
.body h3{font-size:21px;line-height:1.3;font-weight:700;margin-top:1.4em}.body h4{font-size:17px;font-weight:700}
.body ul,.body ol{padding-left:1.4em}.body li+li{margin-top:.4em}
.body a:not(.button){color:var(--accent);text-underline-offset:3px}
a.button{display:inline-block;background:var(--fill);color:#fff;font-weight:600;text-decoration:none;padding:12px 26px;border-radius:999px}
.body blockquote{margin-left:0;margin-right:0;padding-left:20px;border-left:3px solid var(--accent);font:italic 400 21px/1.5 Newsreader,Georgia,serif}
.body img{max-width:100%;height:auto;border-radius:16px}.body figure{margin-left:0;margin-right:0}.body figcaption{margin-top:8px;font-size:14px;opacity:.65}
.body table{display:block;overflow-x:auto;width:100%;border-collapse:collapse;font-size:15px}.body th,.body td{border-bottom:1px solid var(--line);padding:10px 14px 10px 0;text-align:left;vertical-align:top}.body th{font-weight:700}
.body hr{border:0;border-top:1px solid var(--line);margin:2.2em 0}
.body details{border-bottom:1px solid var(--line);padding:16px 0;margin-top:0}.body summary{font-weight:700;cursor:pointer}.body details>:not(summary){margin-top:12px}
.body iframe,.video{width:100%;height:auto;aspect-ratio:16/9;border:0;border-radius:16px;display:block}
.video{display:grid;place-items:center;background:var(--card);border:1px solid var(--line);font-weight:600}
.body pre{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;font-size:14px}
.body .note{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px 22px}
.body .lead{font-size:20px;line-height:1.6;opacity:.8}.body .center{text-align:center}
`;
