# Small SEI improvements: checks of the downloaded files (stages 3 and 6)

Completes "Download" in `melhorias-pequenas-sei-varios.md` and "Clean file" in `melhorias-pequenas-sei-html.md`.

**Never save an error page as a document.** `seiPedidos.baixar` accepts any answer with status 200, also the login page.
- Any document: address ending in `login.php` or a page with the field `pwdSenha` = "A sessão do SEI terminou."; stop the whole list.
- External: accepted with `Content-Disposition: attachment` or with the first bytes of a known type (PDF, ZIP/Office, image). An HTML page without `Content-Disposition` = failure with the reason.
- Made in the SEI: accepted only with a mark of the document page. Choose the mark from the saved raw pages and test it on all of them, plus the login page and an error page.

**Chrome and big files.** `salvarEmDownloads` uses a `data:` address in the Chrome service worker; Chrome may refuse one above about 2 MB (suspected, not tested).
- Make the `Blob` address in the offscreen page (the Chrome package already has the `offscreen` permission, `scripts/empacotar-chrome.js`) and release it when the download ends. Firefox keeps the `Blob` in the background.
- Test with a file above 2 MB. If the download does not start, the document goes to the list of failures with the reason; never "baixado" without the answer of the browser.
