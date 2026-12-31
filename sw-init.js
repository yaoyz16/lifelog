// Service Worker 注册 + 版本强制更新
if('serviceWorker'in navigator){
  navigator.serviceWorker.register('sw.js').catch(function(){});
  (function(){
    var EXPECTED='20270102H';
    fetch('app.js?v='+EXPECTED,{cache:'no-store'})
      .then(function(r){return r.text();})
      .then(function(txt){
        if(txt.indexOf('setDrinkType')<0 || txt.indexOf('_migrateToken')<0){
          if('caches' in window){
            caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k);});});
          }
          location.reload(true);
        }
      })
      .catch(function(){});
  })();
}
