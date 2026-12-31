// Used before a learner ever needs the much larger example corpus.
(function (root) {
  'use strict';
  const aliases = {reservior:'reservoir', uptodate:'up-to-date'};
  const key = s => String(s||'').trim().toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ');
  function display(word) {
    const k=key(word);
    return Object.hasOwn(aliases,k) ? aliases[k] : word;
  }
  // Keep the requested accent before preferring higher-quality voices within it.
  function voice(voices, target, selected) {
    const locale = s => String(s||'').replace(/_/g,'-').toLowerCase();
    const requested=locale(target), family=requested.split('-')[0];
    const options=voices.filter(v=>locale(v.lang).split('-')[0]===family);
    if(selected){const chosen=options.find(v=>v.voiceURI===selected);if(chosen)return chosen;}
    const score=v=> (locale(v.lang)===requested?100:0)
      + (/Natural|Neural|Enhanced|Premium|Online/i.test(v.name)?12:0)
      + (/Google/i.test(v.name)?4:0)
      - (/compact|eSpeak|Festival|Desktop/i.test(v.name)?2:0);
    return options.reduce((best,v)=>!best||score(v)>score(best)?v:best,null);
  }
  if (!root.VocabUsage) root.VocabUsage=Object.freeze({display,voice});
})(window);
