/* Denon AVR Dashboard · v2.1.0 · integrated remote panel */
(() => {
  "use strict";
  const VERSION = "2.1.0";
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
  function related(states, entities, main, extra = [], hide = [], devices = []) {
    const selected = entities.find(e => e.entity_id === main);
    const device = selected?.device_id;
    // Denon AVR Plus puts receiver settings on direct child devices.
    const children = new Set(device && selected.platform === "denonavr_plus"
      ? devices.filter(d => d.via_device_id === device).map(d => d.id) : []);
    const ids = device ? entities.filter(e => !e.disabled_by && (e.device_id === device ||
      (e.platform === selected.platform && children.has(e.device_id)))).map(e => e.entity_id) : [];
    return uniq([...ids,...extra]).filter(id => id !== main && !hide.includes(id) && states[id]).map(id => states[id]);
  }
  function menuRemote(states, entities, devices, main, hide = []) {
    const selected = entities.find(e => e.entity_id === main);
    const device = devices.find(d => d.id === selected?.device_id);
    if (!device || device.via_device_id || selected.platform !== "denonavr_plus" ||
        secondary(name(states[main])+" "+main) || !available(states[main]) ||
        ["off","standby"].includes(states[main].state)) return null;
    const matches = entities.filter(e => e.device_id === device.id && e.platform === selected.platform &&
      !e.disabled_by && !e.hidden_by && domain(e.entity_id) === "remote" && !hide.includes(e.entity_id) &&
      available(states[e.entity_id]) && states[e.entity_id].state === "on");
    return matches.length === 1 ? matches[0].entity_id : null;
  }
  function group(s) {
    const key = normal(name(s)+" "+s.entity_id);
    if(domain(s.entity_id)==="media_player") return "stream";
    if(/(center|subwoofer|surround|front (left|right)|speaker|lautsprecher|kanal)/.test(key)) return "speaker";
    if(/(audyssey|multeq|dynamic|dynamisch|dialog|restorer|audio delay|audio wieder|graphic eq|range compression|klang|sound|equalizer|\bbass\b|\btreble\b|\btone control\b|\beq\b)/.test(key)) return "sound";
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
    :host{min-height:100%;background:var(--primary-background-color,#f3f5f7);--avr-accent:var(--primary-color,#0c9d93)}
    .toolbar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:12px clamp(14px,3vw,34px);min-height:60px;background:var(--app-header-background-color,var(--card-background-color,#fff));color:var(--app-header-text-color,var(--primary-text-color,#202630));border-bottom:1px solid var(--divider-color,#dce1e6)}
    .toolbar h1{font-size:1.28rem;font-weight:650;margin:0;flex:1}
    .dashboard{max-width:1450px;margin:auto;padding:clamp(14px,3vw,30px);gap:20px}
    .page-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .page-top h2{margin:0;font-size:clamp(1.35rem,3vw,2.1rem);letter-spacing:-.03em}
    .workspace{display:grid;grid-template-columns:minmax(290px,420px) minmax(0,1fr);gap:20px;align-items:start}
    .hero.remote{background:linear-gradient(155deg,#263744,#151f29 45%,#202e39);color:#eaf2f4;border:1px solid #536775;border-radius:32px;padding:24px;box-shadow:0 12px 30px #15273130,inset 0 1px 0 #ffffff20;gap:19px}
    .remote .top{align-items:flex-start}.remote .title{font-size:1.05rem;letter-spacing:.03em}
    .remote .display{background:#0b141a;border:1px solid #50636d;padding:16px;border-radius:14px;box-shadow:inset 0 2px 6px #0008;display:grid;gap:8px;min-height:115px}
    .display .source-readout{font-weight:700;font-size:1.35rem;color:#c3f7e9;white-space:normal;overflow-wrap:anywhere}
    .readout{display:flex;justify-content:space-between;gap:8px;align-items:end;color:#91aaa8;font-size:.85rem}
    .readout strong{font-size:1.5rem;color:#c3f7e9;font-variant-numeric:tabular-nums}
    .now-playing{display:flex;align-items:center;gap:10px;overflow-wrap:anywhere;border-top:1px solid #50636d;padding-top:10px}
    .now-playing img{width:48px;height:48px;object-fit:cover;border-radius:6px;flex-shrink:0}.now-playing div{min-width:0}
    .menu-note{font-size:.77rem;line-height:1.4;color:#b5c2c9;margin-top:8px}
    .remote-caption{font-size:.77rem;letter-spacing:.09em;text-transform:uppercase;color:#b5c2c9;font-weight:650;margin:0 0 8px}
    .remote .button{border-radius:11px;background:linear-gradient(#3c4d59,#2c3b46);border:1px solid #536673;box-shadow:0 3px 0 #101920;min-height:46px;color:#f2f7f8;font-size:.84rem;text-align:center;padding:11px 8px}
    .remote .button:not(:disabled):active{transform:translateY(2px);box-shadow:none}
    .remote .button.active{border-color:#5ce1c4;color:#afffe9;background:#21483f;box-shadow:0 3px 0 #102b26}
    .remote .power{border-radius:50%;height:52px;width:52px;min-height:52px;padding:0;background:#6c3036;border-color:#a15c5c}
    .remote .power ha-icon{--mdc-icon-size:26px}
    .remote .power.on{background:#23694f;border-color:#52ba91}.keys{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
    .keys .button{overflow-wrap:anywhere;white-space:normal}.remote select{margin-top:7px;min-height:43px;background:#1a2933;border-color:#566a74}
    .vol-keys{display:grid;grid-template-columns:1fr 1.15fr 1fr;gap:10px;align-items:center}
    .vol-keys .button{min-height:62px;flex-direction:column;gap:4px}.vol-keys .button ha-icon{--mdc-icon-size:24px}
    .vol-keys .mute{border-radius:999px;min-height:70px}.remote .slider{margin:7px 0 11px}.remote .slider output{display:none}
    .config-area{display:grid;gap:14px;min-width:0}.config-area h3{margin:3px 0 0;font-size:1.2rem}
    .config-area .grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}
    .section{background:var(--card-background-color,#fff);border-radius:16px}.section-head{min-height:52px}.row-control button{min-height:42px}
    .remote .actions{justify-content:center}.remote .actions .button{flex:1}
    :host([narrow]) .workspace{grid-template-columns:minmax(0,1fr)}:host([narrow]) .hero.remote{max-width:490px;width:100%;margin:auto}
    @media(max-width:850px){.workspace{grid-template-columns:1fr}.hero.remote{max-width:490px;width:100%;margin:auto}.dashboard{padding:14px}.toolbar{position:static}}
    @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
  `;
  class DenonAvrPanel extends HTMLElement {
    constructor(){super();this.attachShadow({mode:"open"});this._entities=[];this._devices=[];this._registryStatus="idle";this._selected="";this._error="";this._busy=false;this._config={};}
    set panel(panel) {
      const config=panel?.config||{};
      const next={entity:config.entity||"",entities:Array.isArray(config.entities)?config.entities:[]};
      if(JSON.stringify(next)===JSON.stringify(this._config))return;
      this._config=next;this._selected="";this._signature="";this.render();
    }
    set narrow(value){this._narrow=value;this.toggleAttribute("narrow",!!value);const menu=this.shadowRoot?.querySelector("ha-menu-button");if(menu)menu.narrow=value;}
    set route(value){this._route=value;}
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
    receiver(s,items,menuId=null){
      const a=s.attributes||{},id=s.entity_id,ok=available(s),on=ok&&!["off","standby"].includes(s.state);
      const remote=node("section","hero remote");remote.setAttribute("aria-label","AV-Receiver Fernbedienung");
      const top=node("div","top"),head=node("div");
      head.append(node("div","muted","AV RECEIVER"),node("h2","title",name(s)));
      const status=node("span","status");status.append(node("span","dot"+(on?" on":"")),node("span","",label(s.state)));head.append(status);
      const power=on?"turn_off":"turn_on",powerButton=button("","mdi:power",()=>this.call(id,power),!ok||!feature(s,on?256:128));
      powerButton.classList.add("power");if(on)powerButton.classList.add("on");powerButton.setAttribute("aria-label",on?"Receiver ausschalten":"Receiver einschalten");powerButton.title=on?"Ausschalten":"Einschalten";
      top.append(head,powerButton);remote.append(top);
      const screen=node("div","display"),readout=node("div","readout");screen.append(node("div","muted","AKTUELLER EINGANG"),node("div","source-readout",on?(a.source||"—"):label(s.state)));
      const volText=on&&Number.isFinite(a.volume_db)?a.volume_db.toLocaleString("de-DE",{maximumFractionDigits:2})+" dB":on&&Number.isFinite(a.volume_level)?Math.round(a.volume_level*100)+" %":"—";
      readout.append(node("span","",a.sound_mode||"—"),node("strong","",volText));screen.append(readout);
      if(on&&Number.isFinite(a.max_volume_db))screen.append(node("div","muted","Max. "+a.max_volume_db.toLocaleString("de-DE",{maximumFractionDigits:2})+" dB"));
      const title=typeof a.media_title==="string"?a.media_title.trim():"",artist=typeof a.media_artist==="string"?a.media_artist.trim():"";
      const picture=typeof a.entity_picture==="string"&&/^\/(?![\/\\])/.test(a.entity_picture)&&!a.entity_picture.includes("\\")&&!/[\x00-\x20\x7f]/.test(a.entity_picture)?a.entity_picture:"";
      if(on&&(title||artist||picture)){
        const now=node("div","now-playing"),details=node("div");
        if(picture){const img=node("img");img.setAttribute("src",picture);img.setAttribute("alt","");img.setAttribute("loading","lazy");now.append(img);}
        if(title)details.append(node("div","",title));if(artist)details.append(node("div","muted",artist));
        now.append(details);screen.append(now);
      }
      remote.append(screen);
      const block=(caption)=>{const box=node("div");box.append(node("div","remote-caption",caption));return box;};
      const source=block("Eingangsquelle");
      if(feature(s,2048)&&Array.isArray(a.source_list)&&a.source_list.length){
        const keys=node("div","keys");
        a.source_list.slice(0,12).forEach(v=>{const b=button(v,null,()=>this.call(id,"select_source",{source:v}),!on);if(a.source===v){b.classList.add("active");b.setAttribute("aria-pressed","true");}else b.setAttribute("aria-pressed","false");keys.append(b);});
        source.append(keys);if(a.source_list.length>12)source.append(select(a.source_list,a.source,"Alle Eingänge",v=>this.call(id,"select_source",{source:v}),!on));
      }else source.append(node("div","muted",a.source||"Nicht verfügbar"));
      remote.append(source);
      const volume=block("Lautstärke"),keys=node("div","vol-keys");
      const volCan=feature(s,1024)||(feature(s,4)&&Number.isFinite(a.volume_level));
      const changeVolume=delta=>{const latest=this.states[id],value=latest?.attributes?.volume_level;if(feature(latest,1024))return this.call(id,delta>0?"volume_up":"volume_down");if(feature(latest,4)&&Number.isFinite(value))return this.call(id,"volume_set",{volume_level:Math.round(Math.max(0,Math.min(1,value+delta))*100)/100});};
      const minus=button("VOL −","mdi:minus",()=>changeVolume(-.02),!on||!volCan);
      const mute=button(a.is_volume_muted?"TON AN":"MUTE",a.is_volume_muted?"mdi:volume-off":"mdi:volume-high",()=>this.call(id,"volume_mute",{is_volume_muted:!a.is_volume_muted}),!on||!feature(s,8));mute.classList.add("mute");if(a.is_volume_muted)mute.classList.add("active");
      const plus=button("VOL +","mdi:plus",()=>changeVolume(.02),!on||!volCan);keys.append(minus,mute,plus);volume.append(keys);
      if(feature(s,4))volume.append(range(Number.isFinite(a.volume_level)?Math.round(a.volume_level*100):NaN,0,100,1,"Lautstärke","%",v=>this.call(id,"volume_set",{volume_level:v/100}),!on));
      remote.append(volume);
      const sound=block("Klangmodus");
      if(feature(s,65536)&&Array.isArray(a.sound_mode_list)&&a.sound_mode_list.length){
        const modes=node("div","keys");
        const quick=a.sound_mode_list.slice(0,6);quick.forEach(v=>{const b=button(v,null,()=>this.call(id,"select_sound_mode",{sound_mode:v}),!on);if(a.sound_mode===v)b.classList.add("active");b.setAttribute("aria-pressed",String(a.sound_mode===v));modes.append(b);});sound.append(modes);
        if(a.sound_mode_list.length>6)sound.append(select(a.sound_mode_list,a.sound_mode,"Alle Klangmodi",v=>this.call(id,"select_sound_mode",{sound_mode:v}),!on));
      }else sound.append(node("div","muted",a.sound_mode||"Nicht verfügbar"));
      remote.append(sound);
      const quick=items.find(x=>domain(x.entity_id)==="select"&&/quick ?select|schnellwahl/.test(normal(name(x)+" "+x.entity_id)));
      if(quick&&quick.attributes?.options?.length){
        const section=block("Schnellwahl"),qkeys=node("div","keys");
        quick.attributes.options.forEach(v=>{const b=button(v,null,()=>this.call(quick.entity_id,"select_option",{option:v}),!available(quick));if(quick.state===v)b.classList.add("active");qkeys.append(b);});section.append(qkeys);remote.append(section);
      }
      const players=items.filter(x=>domain(x.entity_id)==="media_player"),stream=players.find(x=>/heos|streaming/.test(normal(name(x)+" "+x.entity_id)))||s;
      if([1,16,32,4096,16384].some(bit=>feature(stream,bit))){
        const transport=block("Wiedergabe"),transportKeys=node("div","keys"),sid=stream.entity_id;
        const playOk=available(stream)&&!["off","standby"].includes(stream.state);
        if(feature(stream,16))transportKeys.append(button("Zurück","mdi:skip-previous",()=>this.call(sid,"media_previous_track"),!playOk));
        if(stream.state==="playing"&&feature(stream,1))transportKeys.append(button("Pause","mdi:pause",()=>this.call(sid,"media_pause"),!playOk));
        else if(feature(stream,16384))transportKeys.append(button("Play","mdi:play",()=>this.call(sid,"media_play"),!playOk));
        if(feature(stream,32))transportKeys.append(button("Weiter","mdi:skip-next",()=>this.call(sid,"media_next_track"),!playOk));
        if(feature(stream,4096))transportKeys.append(button("Stop","mdi:stop",()=>this.call(sid,"media_stop"),!playOk));
        transport.append(transportKeys);remote.append(transport);
      }
      if(menuId){
        const menu=block("Receiver-Menü"),menuKeys=node("div","keys");
        const commands=[["Info","info"],["↑","up"],["Option","option"],["←","left"],["OK","enter"],["→","right"],["Zurück","back"],["↓","down"],["Setup","setup_menu_on"],["Setup schließen","setup_menu_off"]];
        commands.forEach(([caption,command])=>menuKeys.append(button(caption,null,()=>{
          if(this._hass.services?.remote?.send_command&&menuRemote(this.states,this._entities,this._devices,id,this._config.hide_entities||[])===menuId)
            return this.call(menuId,"send_command",{command:[command]});
        })));
        menu.append(menuKeys,node("div","menu-note","Experimentell: Tasten sind modellabhängig und nicht an einem echten AVR getestet."));remote.append(menu);
      }
      const bottom=node("div","actions");bottom.append(button("Gerätedetails","mdi:information-outline",()=>this.more(id)));remote.append(bottom);
      return remote;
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
      const s=this.states[id], extra=this._config.entities||[], hide=this._config.hide_entities||[];
      const items=related(this.states,this._entities,id,extra,hide,this._devices);
      // Child zones remain explicit settings, never main-remote shortcuts.
      const selected=this._entities.find(e=>e.entity_id===id);
      const childIds=new Set(selected?.device_id&&selected.platform==="denonavr_plus"?
        this._devices.filter(d=>d.via_device_id===selected.device_id).map(d=>d.id):[]);
      const heroExtra=extra.filter(eid=>!childIds.has(this._entities.find(e=>e.entity_id===eid)?.device_id));
      const heroItems=related(this.states,this._entities,id,heroExtra,hide);
      const menuId=this._hass.services?.remote?.send_command?menuRemote(this.states,this._entities,this._devices,id,hide):null;
      const signature=JSON.stringify([id,s&&[s.state,s.attributes],items.map(x=>[x.entity_id,x.state,x.attributes]),heroItems.map(x=>x.entity_id),menuId,picks.map(p=>[p.entity_id,name(p)]),this._registryStatus,this._error,this._config]);
      if(signature===this._signature)return;this._signature=signature;
      const style=node("style");style.textContent=styles;
      const toolbar=node("header","toolbar"),menu=node("ha-menu-button");menu.hass=this._hass;menu.narrow=this._narrow;toolbar.append(menu,node("h1","","Denon AVR"));
      const refresh=button("","mdi:refresh",()=>{this._signature="";this.loadRegistry();});refresh.title="Entitäten aktualisieren";refresh.setAttribute("aria-label",refresh.title);toolbar.append(refresh);
      const dashboard=node("main","dashboard");
      const heading=node("div","page-top"),htext=node("div");
      htext.append(node("h2","","Fernbedienung"));if(s)htext.append(node("div","muted",name(s)));heading.append(htext);dashboard.append(heading);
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
        const workspace=node("div","workspace"),settings=node("div","config-area");settings.append(node("h3","","Receiver-Einstellungen"));workspace.append(this.receiver(s,heroItems,menuId),settings);dashboard.append(workspace);
        const grouped=[["speaker","Lautsprecher & Pegel","mdi:speaker-multiple"],["sound","Audio & Audyssey","mdi:tune-variant"],["stream","HEOS & weitere Player","mdi:cast-audio"],["system","System & Schnellwahl","mdi:cog-outline"],["other","Weitere Entitäten","mdi:devices"]];
        const grid=node("div","grid");
        for(const [key,title,ico] of grouped){
          const entries=items.filter(x=>group(x)===key).sort((a,b)=>name(a).localeCompare(name(b),"de"));
          if(entries.length)grid.append(this.section(title,ico,entries));
        }
        if(items.length)settings.append(grid);
        else settings.append(node("div","notice",this._registryStatus==="loading"?"Zugehörige Entitäten werden geladen …":"Keine weiteren aktiven Geräte-Entitäten gefunden. Optional können vorhandene Entitäten unter entities ergänzt werden."));
      }
      this.shadowRoot.replaceChildren(style,toolbar,dashboard);
    }
  }
  if(!customElements.get("denon-avr-remote-panel"))customElements.define("denon-avr-remote-panel",DenonAvrPanel);
  if(typeof module!=="undefined"&&module.exports)module.exports={candidates,related,group,available,feature,menuRemote,DenonAvrPanel};
})();
