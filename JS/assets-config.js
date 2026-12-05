/* 所有素材仍是原始像素/音频数据；字体使用根目录 font 文件夹。 */
const DogRaceAssetLoader = (() => {
 const base = new URL('../', document.currentScript.src);
 let visionPromise = null;
 const url = file => new URL(file, base).href;
 const loadScript = file => new Promise((resolve, reject) => {
  const tag = document.createElement('script');
  tag.src = url(file); tag.async = false;
  tag.onload = resolve;
  tag.onerror = () => {tag.remove();reject(new Error('Unable to load '+file));};
  document.head.append(tag);
 });
 return {
  url,
  loadVision() {
   if(!visionPromise) {
    visionPromise = loadScript('JS/vision-runtime.js')
     .then(() => loadScript('JS/vision-models.js'))
     .then(() => {
      if(!VISION.library || !VISION.loader || !VISION.wasm || !VISION.pose || !VISION.face)
       throw new Error('Camera recognition data is incomplete.');
     }).catch(error => {visionPromise=null;throw error;});
   }
   return visionPromise;
  }
 };
})();
const ASSETS = {font:DogRaceAssetLoader.url('font/DarumadropOne-Regular.ttf')};
const RACE_ASSETS = {};
const VISION = {};
