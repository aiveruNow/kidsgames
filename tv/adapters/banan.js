// The stats belong below the animal on wide TVs, outside the narrative column.
(() => {
  const panel = document.getElementById("fnDetail");
  const info = panel.querySelector(".fn-info");
  panel.append(document.getElementById("fnStats"));
  function fit() {
    if (!info.clientHeight) return;
    info.style.fontSize = "";
    for (let size = 2.85; size >= 2.1 && info.scrollHeight > info.clientHeight + 1; size -= .1)
      info.style.fontSize = size.toFixed(2) + "vh";
  }
  new ResizeObserver(fit).observe(info);
  new MutationObserver(fit).observe(document.getElementById("fnText"), {childList:true});
})();

window.tvBack = () => {
  const find = selector => document.querySelector(selector);
  if (find('.tb-panel:not([hidden])')) { Topbar.closeMenu(); return true; }
  if (find('#quiz:not([hidden])')) { find('#playBack').click(); return true; }
  if (find('#home:not([hidden])') && !find('.overlay:not([hidden])')) return false;
  return !document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}));
};
