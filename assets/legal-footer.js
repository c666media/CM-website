/* One compact legal row; existing footer styling and links are retained. */
(function(){
  if(window.cmLegalFooterLoaded)return;window.cmLegalFooterLoaded=true;
  var css=document.createElement('link');css.rel='stylesheet';css.href='/assets/legal-policy.css?v=1';document.head.appendChild(css);
  var routes=[["/terms-and-conditions/","Terms"],["/privacy-policy/","Privacy"],["/refund-policy/","Refunds"],["/service-delivery-policy/","Delivery"],["/about/","About"],["/contact/","Contact"],["/verify/","Verify"]];
  function enhance(){
    var foot=document.querySelector('footer');
    if(!foot){
      if(document.getElementById('root')&&!document.querySelector('main'))return;
      foot=document.createElement('footer');foot.className='cm-legal-new';foot.textContent='© Corceptive Media LLC';document.body.appendChild(foot);
    }
    var target=foot.querySelector('.service-footer-bottom')||foot;
    if(target.querySelector('.cm-legal-links'))return;
    target.classList.add('cm-legal-compact');
    Array.from(target.childNodes).filter(function(n){return n.nodeType===3;}).forEach(function(n){n.nodeValue=n.nodeValue.replace(/Corceptive Media(?! LLC)(?=[.\s·]|$)/g,'Corceptive Media LLC');});
    var span=document.createElement('span');span.className='cm-legal-links';
    routes.forEach(function(pair){if(foot.querySelector('a[href="'+pair[0]+'"]')||foot.querySelector('a[href="'+pair[0].replace(/\/$/,'')+'"]'))return;span.appendChild(document.createTextNode(' · '));var a=document.createElement('a');a.href=pair[0];a.textContent=pair[1];span.appendChild(a);});
    target.appendChild(span);
  }
  function init(){enhance();if(document.getElementById('root')){var observer=new MutationObserver(enhance);observer.observe(document.getElementById('root'),{childList:true,subtree:true});}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
