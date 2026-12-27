/* Denon AVR Dashboard · v1.0.0 · Home Assistant frontend only */
(() => {
  "use strict";
  const VERSION = "1.0.0";
  const domain = id => id.split(".")[0];
  const available = s => !!s && s.state !== "unavailable" && (s.state !== "unknown" || ["button","input_button"].includes(domain(s.entity_id)));
  const name = s => s?.attributes?.friendly_name || s?.entity_id || "";
  const normal = s => String(s || "").toLowerCase().replace(/[_-]/g, " ");
  const denon = s => /\b(denon|marantz|denonavr|avr[ -]?[sx]\d)\b/i.test(normal(s));
  const secondary = s => /\b(heos|zone\s*[23]|zone[23]|streaming)\b/i.test(normal(s));
  const list = obj => Array.isArray(obj) ? obj : Object.values(obj || {});
  const uniq = array => [...new Set(array)];
  const label = s => ({on:"Ein",off:"Aus",unavailable:"Nicht verfügbar",unknown:"Unbekannt",idle:"Leerlauf",playing:"Wiedergabe",paused:"Pausiert",standby:"Standby",muted:"Stumm"}[s] || s);
  const feature = (s, bit) => Boolean((Number(s?.attributes?.supported_features) || 0) & bit);
  function candidates(states, entities, devices) {
    const byId = new Map(entities.map(e => [e.entity_id, e]));
    const devs = new Map(devices.map(d => [d.id,d]));
    return Object.values(states).filter(s => domain(s.entity_id) === "media_player").filter(s => {
      const e = byId.get(s.entity_id), d = devs.get(e?.device_id);
      return denon([s.entity_id,name(s),s.attributes?.manufacturer,e?.platform,d?.manufacturer,d?.model,d?.name,d?.name_by_user].join(" "));
    }).sort((a,b) => Number(secondary(name(a)+" "+a.entity_id))-Number(secondary(name(b)+" "+b.entity_id)) || name(a).localeCompare(name(b)));
  }
  function related(states, entities, main, extra = [], hide = []) {
    const device = entities.find(e => e.entity_id===main)?.device_id;
    const ids = device ? entities.filter(e => e.device_id === device && !e.disabled_by).map(e => e.entity_id) : [];
    return uniq([...ids,...extra]).filter(id => id !== main && !hide.includes(id) && states[id]).map(id => states[id]);
  }
  function group(s) {
    const key = normal(name(s)+" "+s.entity_id);
    if(domain(s.entity_id)==="media_player") return "stream";
    if(/(center|subwoofer|surround|front (left|right)|speaker|lautsprecher|kanal)/.test(key)) return "speaker";
    if(/(audyssey|multeq|dynamic|dynamisch|dialog|restorer|audio delay|audio wieder|graphic eq|range compression|klang|sound|equalizer|\beq\b)/.test(key)) return "sound";
    if(/(sleep|timer|eco|bluetooth|quick select|quickselect|preset)/.test(key)) return "system";
    return "other";
  }
  function node(tag, cls, txt) {
    const e = document.createElement(tag);
    if(cls) e.className=cls;
    if(txt!==undefined) e.textContent=txt;
    return e;
  }
  function icon(id) {
    const el = node("ha-icon"); el.setAttribute("icon",id); return el;
  }
  function button(txt, symbol, fn, disabled=false) {
    const b=node("button","button"); b.type="button"; b.disabled=disabled;
    if(symbol) b.append(icon(symbol)); b.append(document.createTextNode(txt)); b.addEventListener("click",fn); return b;
  }
  function option(value,text) { const el=node("option","",text);el.value=value;return el; }
  function select(values,current,caption,fn,disabled=false) {
    const el=node("select"); el.setAttribute("aria-label",caption); el.disabled=disabled;
    if(!values.includes(current)) { const placeholder=option("",current?label(current):"Auswählen");placeholder.disabled=true;el.append(placeholder); }
    values.forEach(v=>el.append(option(v,v)));el.value=values.includes(current)?current:"";
    el.addEventListener("change",()=>fn(el.value));return el;
  }
  function range(current,min,max,step,caption,unit,fn,disabled=false) {
    const wrap=node("div","slider");
    const el=node("input");el.type="range";el.min=min;el.max=max;el.step=step;el.disabled=disabled;
    el.value=Number.isFinite(current)?current:min;el.setAttribute("aria-label",caption);
    const out=node("output","",Number.isFinite(current)?current+" "+unit:"—");
    el.addEventListener("input",()=>out.textContent=el.value+" "+unit);
    el.addEventListener("change",()=>fn(Number(el.value)));wrap.append(el,out);return wrap;
  }
  const styles = `
    :host{display:block;color:var(--primary-text-color,#202630);font:inherit;--avr-accent:var(--primary-color,#00a6a6)}
    *{box-sizing:border-box}ha-card{overflow:hidden;background:var(--card-background-color,#fff);border-radius:var(--ha-card-border-radius,18px)}
    .dashboard{padding:clamp(12px,2.4vw,25px);display:grid;gap:14px}
    .hero{border-radius:19px;background:linear-gradient(135deg,#102128,#202c3b 80%);color:#fff;padding:22px;display:grid;gap:18px}
    .top,.row,.actions,.section-head,.volume-label{display:flex;align-items:center;gap:10px}.top,.row,.section-head,.volume-label{justify-content:space-between}
    .title{font-size:clamp(1.3rem,3vw,2rem);font-weight:700;line-height:1.15;margin:0;overflow-wrap:anywhere}
    .muted{color:var(--secondary-text-color,#64748b);font-size:.84rem;line-height:1.4}.hero .muted{color:#a6bbc5}
    .status{font-size:.85rem;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}.dot{width:9px;height:9px;border-radius:50%;background:#a6bbc5}.dot.on{background:#45dfaf;box-shadow:0 0 9px #45dfaf88}
    .hero-grid,.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .hero-box{background:#ffffff0b;border:1px solid #ffffff20;border-radius:13px;padding:12px;min-width:0}
    .hero-box .muted{margin-bottom:7px}.volume{display:grid;gap:6px}.volume-label strong{font-size:1.6rem;font-variant-numeric:tabular-nums}
    .section{border:1px solid var(--divider-color,#dce1e6);border-radius:15px;overflow:hidden;min-width:0;align-self:start}
    .section-head{padding:13px 15px;background:var(--secondary-background-color,#f3f5f7);font-weight:650;font-size:1rem}
    .section-head ha-icon{color:var(--avr-accent)}.section-head span{flex:1}
    .row{padding:12px 14px;min-height:48px;border-top:1px solid var(--divider-color,#dce1e6);overflow-wrap:anywhere}
    .row-label{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}.row-control{min-width:0;max-width:60%;flex-shrink:0;display:grid;gap:6px}
    button,select,input{font:inherit;color:inherit}button,select{border:1px solid var(--divider-color,#dce1e6);border-radius:10px;padding:9px;background:var(--secondary-background-color,#f3f5f7)}
    button{cursor:pointer;min-height:38px;display:inline-flex;gap:6px;align-items:center;justify-content:center;line-height:1.15}button ha-icon{--mdc-icon-size:18px}
    button:hover:not(:disabled){filter:brightness(.96)}button:disabled,select:disabled,input:disabled{opacity:.52;cursor:not-allowed}
    button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--avr-accent);outline-offset:3px}
    select{width:100%;max-width:100%;min-width:0}.hero button,.hero select{color:#fff;background:#ffffff0e;border-color:#ffffff30}.hero select option{background:#203340;color:#fff}
    .primary{background:#13b6a1!important;color:#0c2927!important;border-color:transparent!important;font-weight:650}
    .actions{flex-wrap:wrap}.slider{display:flex;align-items:center;gap:8px;min-width:0}.slider input{min-width:40px;width:100%;accent-color:var(--avr-accent)}
    .hero input{accent-color:#42d7bb}.slider output{white-space:nowrap;font-variant-numeric:tabular-nums;font-size:.84rem}
    .error,.notice{padding:12px;border-radius:10px;background:var(--secondary-background-color,#f3f5f7);line-height:1.45}.error{border:1px solid var(--error-color,#b91c1c);color:var(--error-color,#b91c1c)}
    .footer{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.empty{padding:20px;display:grid;gap:12px}
    .receiver-select{display:flex;gap:10px;align-items:center}.receiver-select select{flex:1}
    @media(max-width:680px){.hero-grid,.grid{grid-template-columns:1fr}.dashboard{padding:10px}.hero{padding:16px}.row{padding:10px}.row-control{max-width:57%}}
    @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
  `;
  class DenonAvrDashboard extends HTMLElement {
    constructor(){super();this.attachShadow({mode:"open"});this._entities=[];this._devices=[];this._registryStatus="idle";this._selected="";this._error="";this._busy=false;}
    setConfig(config) {
      if(config.entity && (typeof config.entity!=="string" || !config.entity.startsWith("media_player."))) throw new Error("entity muss eine media_player-Entität sein.");
      for(const k of ["entities","hide_entities"]) if(config[k]!==undefined && (!Array.isArray(config[k]) || config[k].some(x=>typeof x!=="string"))) throw new Error(k+" muss eine Liste von Entitäts-IDs sein.");
      this._config={...config};this._selected="";this._signature="";this.render();
    }
    static getStubConfig(){return {};}
    static getConfigElement(){return document.createElement("denon-avr-dashboard-editor");}
    getCardSize(){return 10;}
    set hass(hass) {
      this._hass=hass;
      if(this._registryStatus==="idle") this.loadRegistry();
      this.render();
    }
    connectedCallback(){this.render();}
    async loadRegistry(){
      if(!this._hass || this._registryStatus==="loading")return;
      this._registryStatus="loading";
      const hass=this._hass;
      try{
        const result=await Promise.allSettled([hass.callWS({type:"config/entity_registry/list"}),hass.callWS({type:"config/device_registry/list"})]);
        this._entities = result[0].status==="fulfilled"?list(result[0].value):list(hass.entities);
        this._devices = result[1].status==="fulfilled"?list(result[1].value):list(hass.devices);
        this._registryStatus=this._entities.length?"ready":"limited";
      }catch{this._entities=list(hass.entities);this._devices=list(hass.devices);this._registryStatus=this._entities.length?"ready":"limited";}
      this._signature="";this.render();
    }
    get states(){return this._hass?.states||{};}
    get picks(){return candidates(this.states,this._entities,this._devices);}
    more(id){this.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:id},bubbles:true,composed:true}));}
    async call(id,service,data={}){
      if(!available(this.states[id])||this._busy)return;
      this._busy=true;this._error="";
      try{
        const d=domain(id);
        if(!this._hass.services?.[d]?.[service])throw new Error("Dienst nicht verfügbar: "+d+"."+service);
        await this._hass.callService(d,service,{...data,entity_id:id});
      }catch(e){this._error=e?.message||"Steuerung fehlgeschlagen.";}
      finally{this._busy=false;this._signature="";this.render();}
    }
    receiver(s){
      const a=s.attributes||{},id=s.entity_id, ok=available(s), on=ok&&!["off","standby"].includes(s.state);
      const hero=node("section","hero");
      const top=node("div","top"), head=node("div");
      head.append(node("div","muted","AV-Receiver"),node("h2","title",this._config.title||name(s)));
      const status=node("span","status");status.append(node("span","dot"+(on?" on":"")),node("span","",label(s.state)));
      const buttons=node("div","actions");
      const power=on?"turn_off":"turn_on";
      if(feature(s,on?256:128)){const b=button(on?"Ausschalten":"Einschalten","mdi:power",()=>this.call(id,power),!ok);b.classList.add("primary");buttons.append(b);}
      buttons.append(button("Details","mdi:information-outline",()=>this.more(id)));
      top.append(head,status);hero.append(top,buttons);
      const selections=node("div","hero-grid");
      for(const [caption,attr,options,bit,service,key] of [
        ["Quelle","source","source_list",2048,"select_source","source"],
        ["Klangmodus","sound_mode","sound_mode_list",65536,"select_sound_mode","sound_mode"]
      ]) {
        const box=node("div","hero-box");box.append(node("div","muted",caption));
        if(feature(s,bit)&&Array.isArray(a[options])&&a[options].length)box.append(select(a[options],a[attr],caption,v=>this.call(id,service,{[key]:v}),!on));
        else box.append(node("div","",a[attr]||"—"));
        selections.append(box);
      }
      hero.append(selections);
      const volume=node("div","hero-box volume"),vl=node("div","volume-label");
      vl.append(node("span","","Lautstärke"),node("strong","",Number.isFinite(a.volume_level)?Math.round(a.volume_level*100)+" %":"—"));volume.append(vl);
      if(feature(s,4))volume.append(range(Number.isFinite(a.volume_level)?Math.round(a.volume_level*100):NaN,0,100,1,"Lautstärke","%",v=>this.call(id,"volume_set",{volume_level:v/100}),!on));
      const va=node("div","actions");
      if(feature(s,1024)){va.append(button("Leiser","mdi:volume-minus",()=>this.call(id,"volume_down"),!on),button("Lauter","mdi:volume-plus",()=>this.call(id,"volume_up"),!on));}
      if(feature(s,8))va.append(button(a.is_volume_muted?"Ton an":"Stumm",a.is_volume_muted?"mdi:volume-off":"mdi:volume-high",()=>this.call(id,"volume_mute",{is_volume_muted:!a.is_volume_muted}),!on));
      volume.append(va);hero.append(volume);
      return hero;
    }
    control(s){
      const d=domain(s.entity_id), a=s.attributes||{},id=s.entity_id, ok=available(s);
      if(d==="select"||d==="input_select")return select(Array.isArray(a.options)?a.options:[],s.state,name(s),v=>this.call(id,"select_option",{option:v}),!ok);
      if(d==="number"||d==="input_number"){
        const min=Number(a.min),max=Number(a.max),step=Number(a.step)||1;
        if(Number.isFinite(min)&&Number.isFinite(max)&&max>min)return range(ok?Number(s.state):NaN,min,max,step,name(s),a.unit_of_measurement||"",v=>this.call(id,"set_value",{value:v}),!ok);
      }
      if(d==="switch"||d==="input_boolean")return button(s.state==="on"?"Aus":"Ein",s.state==="on"?"mdi:toggle-switch":"mdi:toggle-switch-off-outline",()=>this.call(id,s.state==="on"?"turn_off":"turn_on"),!ok);
      if(d==="button"||d==="input_button")return button("Ausführen","mdi:gesture-tap-button",()=>this.call(id,"press"),!ok);
      if(d==="media_player"){
        const box=node("div"),buttons=node("div","actions");
        if(feature(s,128)&&["off","standby"].includes(s.state))buttons.append(button("Ein",null,()=>this.call(id,"turn_on"),!ok));
        if(feature(s,256)&&!["off","standby"].includes(s.state))buttons.append(button("Aus",null,()=>this.call(id,"turn_off"),!ok));
        if(s.state==="playing"&&feature(s,1))buttons.append(button("Pause",null,()=>this.call(id,"media_pause"),!ok));
        else if(feature(s,16384))buttons.append(button("Play",null,()=>this.call(id,"media_play"),!ok));
        if(feature(s,4096))buttons.append(button("Stop",null,()=>this.call(id,"media_stop"),!ok));
        if(feature(s,4))box.append(range(Number.isFinite(a.volume_level)?Math.round(a.volume_level*100):NaN,0,100,1,name(s)+" Lautstärke","%",v=>this.call(id,"volume_set",{volume_level:v/100}),!ok||["off","standby"].includes(s.state)));
        if(feature(s,2048)&&a.source_list?.length)box.append(select(a.source_list,a.source,name(s)+" Quelle",v=>this.call(id,"select_source",{source:v}),!ok));
        box.append(buttons,button("Details","mdi:information-outline",()=>this.more(id)));return box;
      }
      return button("Details","mdi:information-outline",()=>this.more(id));
    }
    section(title,symbol,items){
      const section=node("section","section"),head=node("div","section-head");head.append(icon(symbol),node("span","",title),node("small","muted",String(items.length)));section.append(head);
      for(const s of items){
        const row=node("div","row"),left=node("div","row-label"),right=node("div","row-control");
        const state=domain(s.entity_id)==="button"?"":label(s.state)+(s.attributes?.unit_of_measurement?" "+s.attributes.unit_of_measurement:"");
        left.append(node("span","",name(s)));if(state)left.append(node("span","muted",state));
        right.append(this.control(s));row.append(left,right);section.append(row);
      }
      return section;
    }
    render(){
      if(!this._config||!this._hass||!this.shadowRoot)return;
      // Do not replace active form controls during unrelated HA state updates.
      const active=this.shadowRoot.activeElement;
      if(active && ["INPUT","SELECT"].includes(active.tagName) && !this._error && this._signature){
        if(this._focusWait!==active){this._focusWait=active;active.addEventListener("blur",()=>{this._focusWait=null;this._signature="";this.render();},{once:true});}return;
      }
      const picks=this.picks, primary=picks.filter(s=>!secondary(name(s)+" "+s.entity_id));
      const id=this._config.entity||this._selected||(primary.length===1?primary[0].entity_id:picks.length===1?picks[0].entity_id:"");
      const s=this.states[id], items=related(this.states,this._entities,id,this._config.entities||[],this._config.hide_entities||[]);
      const signature=JSON.stringify([id,s&&[s.state,s.attributes],items.map(x=>[x.entity_id,x.state,x.attributes]),picks.map(p=>[p.entity_id,name(p)]),this._registryStatus,this._error,this._config]);
      if(signature===this._signature)return;this._signature=signature;
      const style=node("style");style.textContent=styles;
      const card=node("ha-card"),dashboard=node("div","dashboard");card.append(dashboard);
      if(!this._config.entity && (picks.length>1||!s)){
        const choices=picks.length?picks:Object.values(this.states).filter(x=>domain(x.entity_id)==="media_player");
        const box=node("div","receiver-select");box.append(node("span","","Receiver"));
        const picker=node("select");picker.setAttribute("aria-label","Receiver auswählen");picker.append(option("","Receiver auswählen"));
        choices.forEach(x=>picker.append(option(x.entity_id,name(x)+" · "+x.entity_id)));picker.value=id||"";
        picker.addEventListener("change",()=>{this._selected=picker.value;picker.blur();this._signature="";this.render();});box.append(picker);dashboard.append(box);
      }
      if(this._error){const err=node("div","error",this._error);err.setAttribute("role","alert");dashboard.append(err);}
      if(!s){dashboard.append(node("div","notice",this._registryStatus==="loading"?"Geräte werden gesucht …":"Kein Receiver ausgewählt oder nicht gefunden. Wähle einen vorhandenen Media Player oder setze entity in der Kartenkonfiguration."));}
      else{
        dashboard.append(this.receiver(s));
        const grouped=[["speaker","Lautsprecher & Pegel","mdi:speaker-multiple"],["sound","Audio & Audyssey","mdi:tune-variant"],["stream","HEOS & weitere Player","mdi:cast-audio"],["system","System & Schnellwahl","mdi:cog-outline"],["other","Weitere Entitäten","mdi:devices"]];
        const grid=node("div","grid");
        for(const [key,title,ico] of grouped){
          const entries=items.filter(x=>group(x)===key).sort((a,b)=>name(a).localeCompare(name(b),"de"));
          if(entries.length)grid.append(this.section(title,ico,entries));
        }
        if(items.length)dashboard.append(grid);
        else dashboard.append(node("div","notice",this._registryStatus==="loading"?"Zugehörige Entitäten werden geladen …":"Keine weiteren aktiven Geräte-Entitäten gefunden. Optional können vorhandene Entitäten unter entities ergänzt werden."));
      }
      const footer=node("div","footer");footer.append(node("span","muted","Denon AVR Dashboard "+VERSION),button("Entitäten aktualisieren","mdi:refresh",()=>{this._signature="";this.loadRegistry();}));dashboard.append(footer);
      this.shadowRoot.replaceChildren(style,card);
    }
  }
  class DenonAvrDashboardEditor extends HTMLElement {
    constructor(){super();this.attachShadow({mode:"open"});}
    setConfig(config){this._config={...config};this.render();}
    set hass(hass){const first=!this._hass;this._hass=hass;if(first)this.render();}
    render(){
      if(!this._config||!this._hass)return;
      const form=node("div");form.style.cssText="display:grid;gap:14px;padding:10px";
      const add=(caption,control)=>{const label=node("label","",caption);label.style.cssText="display:grid;gap:6px";control.style.cssText="padding:10px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit";label.append(control);form.append(label);};
      const emit=(key,value)=>{const next={...this._config};if(value==="")delete next[key];else next[key]=value;this._config=next;this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:next},bubbles:true,composed:true}));};
      const title=node("input");title.value=this._config.title||"";title.addEventListener("change",()=>emit("title",title.value));add("Titel",title);
      const picker=node("select");picker.append(option("","Automatisch erkennen"));Object.values(this._hass.states).filter(s=>domain(s.entity_id)==="media_player").sort((a,b)=>name(a).localeCompare(name(b))).forEach(s=>picker.append(option(s.entity_id,name(s)+" · "+s.entity_id)));picker.value=this._config.entity||"";picker.addEventListener("change",()=>emit("entity",picker.value));add("AV-Receiver",picker);
      form.append(node("p","","Weitere vorhandene Entitäten und Ausnahmen können im YAML-Editor unter entities bzw. hide_entities eingetragen werden."));
      this.shadowRoot.replaceChildren(form);
    }
  }
  if(!customElements.get("denon-avr-dashboard"))customElements.define("denon-avr-dashboard",DenonAvrDashboard);
  if(!customElements.get("denon-avr-dashboard-editor"))customElements.define("denon-avr-dashboard-editor",DenonAvrDashboardEditor);
  window.customCards=window.customCards||[];
  if(!window.customCards.some(c=>c.type==="denon-avr-dashboard"))window.customCards.push({type:"denon-avr-dashboard",name:"Denon AVR Dashboard",description:"Steuerzentrale für vorhandene Denon & Marantz Geräte-Entitäten."});
  if(typeof module!=="undefined"&&module.exports)module.exports={candidates,related,group,available,feature,DenonAvrDashboard};
})();
