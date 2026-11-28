const KEY = "stories_v1", SHOW_MS = 3000, MAX_W = 1080, MAX_H = 1920;
const $ = s => document.querySelector(s);
const bar = $("#bar"), file = $("#file"), msg = $("#msg"), viewer = $("#viewer"), stage = $("#stage"), prog = $("#prog");
let stories = [], idx = 0, timer = null, startT = 0;

function load(){
  try { stories = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch(e){ stories = []; }
}
function save(){
  try { localStorage.setItem(KEY, JSON.stringify(stories)); return true; }
  catch(e){ return false; }
}

function purge(){
  const now = Date.now(), n = stories.length;
  stories = stories.filter(s => s.expiresAt > now);
  if (stories.length !== n){ save(); return true; }
  return false;
}
function render(){
  bar.innerHTML = "";
  const add = document.createElement("button");
  add.className = "add"; add.textContent = "+"; add.setAttribute("aria-label", "Agregar historia");
  add.onclick = () => file.click();
  bar.appendChild(add);
  stories.forEach((s, i) => {
    const b = document.createElement("button");
    b.className = "item";
    const left = Math.max(0, s.expiresAt - Date.now());
    b.title = "Expira en " + (left > 3600000 ? Math.ceil(left/3600000) + " h" : Math.ceil(left/1000) + " s");
    b.innerHTML = "<span></span>";
    b.firstChild.style.backgroundImage = "url(" + s.img + ")";
    b.onclick = () => open(i);
    bar.appendChild(b);
  });
}
function resize(f){
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX_W / img.width, MAX_H / img.height);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => rej(new Error("No se pudo leer la imagen"));
    img.src = url;
  });
}
file.onchange = async () => {
  const f = file.files[0]; file.value = "";
  if (!f) return;
  msg.textContent = "";
  if (!f.type.startsWith("image/")){ msg.textContent = "El archivo debe ser una imagen."; return; }
  try {
    const img = await resize(f);
    const ttl = +$("#ttl").value;
    stories.push({ id: Date.now(), img, createdAt: Date.now(), expiresAt: Date.now() + ttl });
    if (!save()){
      stories.pop();
      msg.textContent = "No hay espacio en localStorage. Espera a que expiren historias o sube una imagen más liviana.";
    }
    render();
  } catch(e){ msg.textContent = e.message; }
};

function open(i){ idx = i; viewer.classList.add("on"); buildProg(); play(); }
function closeV(){ viewer.classList.remove("on"); clearInterval(timer); }
function buildProg(){ prog.innerHTML = stories.map(() => "<i><b></b></i>").join(""); }
function play(){
  clearInterval(timer);
  if (purge()){
    render();
    if (!stories.length) return closeV();
    idx = Math.min(idx, stories.length - 1);
    buildProg();
  }
  const s = stories[idx];
  stage.style.backgroundImage = "url(" + s.img + ")";
  $("#info").textContent = (idx + 1) + " / " + stories.length;
  const bs = prog.querySelectorAll("b");
  bs.forEach((b, j) => b.style.width = j < idx ? "100%" : "0");
  startT = Date.now();
  timer = setInterval(() => {
    const p = Math.min(1, (Date.now() - startT) / SHOW_MS);
    bs[idx].style.width = p * 100 + "%";
    if (p >= 1) next();
  }, 40);
}
function next(){ if (idx < stories.length - 1){ idx++; play(); } else closeV(); }
function prev(){ if (idx > 0) idx--; play(); }

$("#close").onclick = e => { e.stopPropagation(); closeV(); };
let x0 = null;
stage.addEventListener("pointerdown", e => { x0 = e.clientX; });
stage.addEventListener("pointerup", e => {
  if (x0 === null || e.target.id === "close") return;
  const dx = e.clientX - x0; x0 = null;
  if (Math.abs(dx) > 50){ dx < 0 ? next() : prev(); return; }   
  (e.clientX - r.left) < r.width / 3 ? prev() : next();         // toque
});
document.addEventListener("keydown", e => {
  if (!viewer.classList.contains("on")) return;
  if (e.key === "Escape") closeV();
  if (e.key === "ArrowRight") next();
  if (e.key === "ArrowLeft") prev();
});

load(); purge(); render();
setInterval(() => { purge(); render(); }, 5000);
