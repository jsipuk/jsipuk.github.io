/* shell.js: the page around the scripts. build.js uses it to make index.html, and "Move it to another Claude" uses it to
   make a copy with your data inside, so the two can't drift apart. */
(GP => {
  GP.NOTE = `
  GLIDEPATH. One file, no libraries, no build needed to run it, and no AI calls, so using it costs no credits.

  FOR THE NEXT CLAUDE
  - Publish this file exactly as it is, by path. Don't print it, rewrite it or reformat it; that only burns the owner's allowance.
  - Capabilities to declare: db with rules [{path:"", read:"owner", write:"owner"}], and downloads: true. It also runs with neither.
  - To add, change or fix DATA, never touch this page. Use the page's database: projects/<id>, tasks/<id>, meetings/<id>, app/main.
    Each document has the shape of a Command Deck state.json item (schema 0.2); store.js lists the extra fields. Open pages update by themselves.
  - The quickest way to help with planning: the owner pastes you the summary from Data, you answer in plain lines such as
    "Chase Priya for the diagram by Fri 5m #tidewell", and they paste those back in.
  - To change the PAGE, find the one section you need below (each starts with a comment naming its file) and edit only that.

  WHAT'S WHERE, in order: core (dates, bank holidays, sun and moon), model (every planning decision), sample (made-up data), io (import and export),
  scene (the WebGL sky), landing (camera moves), audio (sound), stage (the draw loop), store (saving and sync), ui, report, views (screens), app (buttons).
`;
  GP.MOVE = `I've attached glidepath.html, a finished web page I use to run my projects. Please publish it as an artifact exactly as it is, straight from the file. Don't print it, rewrite it or reformat it.

Title: Glidepath
Capabilities, if you can set them: db with the rule path "", read owner, write owner; and downloads.

Any data of mine is inside the file and loads the first time I open the page. When I ask you to change data later, change the page's database documents and leave the page alone. The notes at the top of the file explain the layout.

If you can't publish a file directly, just tell me. It also works if I open it in a browser.`;
  GP.shell = (css, js, data, head = '') => `<!DOCTYPE html>
<html lang="en-GB" data-tab="now">
<head>
<meta charset="utf-8">
<title>Glidepath</title>
<meta name="claude:search" content="Work planner for customers, RFPs, POVs, meetings and follow-ups. Every project is a plane on its way in; the page shows the one next thing to do, plans the week, drafts chasers, writes a manager update, imports calendars and spreadsheets, and plays a landing when a project is finished.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head}<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=B612:wght@400;700&display=swap">
<\!--${GP.NOTE}--\>
<style id="gp-css">${css}</style>
</head>
<body>
<canvas id="sky" aria-hidden="true"></canvas><div id="air"></div>
<div id="app"><header id="top"></header><main id="main"></main><nav id="bar" aria-label="Screens"></nav></div>
<section id="film" hidden aria-live="polite" tabindex="-1"></section><button id="warn" data-do="savecopy" hidden></button><dialog id="sheet"><div></div></dialog><div id="toast" role="status"></div>
<noscript><p style="position:relative;padding:20px">Glidepath needs JavaScript.</p></noscript>
<\script type="application/json" id="gp-data">${data ? data.replace(/</g, '\\u003c') : ''}<\/script>
<\script id="gp-js">${js}<\/script>
</body>
</html>
`;
})(globalThis.GP ??= {});
