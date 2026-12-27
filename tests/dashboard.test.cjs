const test = require("node:test");
const assert = require("node:assert/strict");
global.HTMLElement=class {};
global.customElements={get:()=>undefined,define:()=>{}};
global.window={};
const {candidates,related,group,available,feature,DenonAvrPanel}=require("../custom_components/denon_avr_dashboard/remote-panel.js");
const state=(entity_id, friendly_name, state="on", attrs={})=>({entity_id,state,attributes:{friendly_name,...attrs}});
const states=Object.fromEntries([
 state("media_player.receiver","Wohnzimmer"),
 state("media_player.stream","HEOS Streaming"),
 state("media_player.other","Fernseher"),
 state("select.audio","Audio restorer","Off"),
 state("number.center","Center Volume","0"),
 state("switch.hidden","Dynamic EQ"),
 state("button.refresh","Audyssey aktualisieren","unknown"),
 state("number.other","Anderes Gerät","1"),
].map(x=>[x.entity_id,x]));
const entities=Object.keys(states).map(id=>({entity_id:id,device_id:id.includes("other")?"other":"avr",platform:id.startsWith("media_player.")&&id==="media_player.receiver"?"denonavr":"other",disabled_by:id==="switch.hidden"?"user":null}));
const devices=[{id:"avr",manufacturer:"Denon",model:"AVR-S660H"},{id:"other",manufacturer:"Other"}];
test("manufacturer and registry platform identify renamed receiver; main precedes HEOS",()=>assert.deepEqual(candidates(states,entities,devices).map(x=>x.entity_id),["media_player.receiver","media_player.stream"]));
test("only same device, enabled existing state, explicit extras allowed; exclusion honored",()=>{
 assert.deepEqual(related(states,entities,"media_player.receiver",["number.other","sensor.missing"],["select.audio"]).map(x=>x.entity_id),["media_player.stream","number.center","button.refresh","number.other"]);
});
test("no registry: never guesses unrelated entities by prefix",()=>assert.deepEqual(related(states,[],"media_player.receiver"),[]));
test("groups representative settings",()=>{
 assert.equal(group(states["number.center"]),"speaker");
 assert.equal(group(states["select.audio"]),"sound");
 assert.equal(group(states["button.refresh"]),"sound");
 assert.equal(group(states["media_player.stream"]),"stream");
 assert.equal(group(state("number.sleep_timer","Sleep timer")),"system");
});
test("unavailable values, button unknown state, feature flags",()=>{
 assert.equal(available(state("number.x","X","unknown")),false);
 assert.equal(available(states["button.refresh"]),true);
 assert.equal(available(state("button.x","X","unavailable")),false);
 assert.equal(feature(state("media_player.x","X","on",{supported_features:128+4}),4),true);
 assert.equal(feature(state("media_player.x","X","on",{supported_features:128+4}),8),false);
});
test("service call uses existing entity only; unavailable and unsupported service blocked",async()=>{
 const calls=[];const card=Object.create(DenonAvrPanel.prototype);
 card._hass={states,services:{number:{set_value:{}},button:{press:{}}},callService:async(...a)=>calls.push(a)};
 card.render=()=>{};
 await card.call("number.center","set_value",{value:2});
 await card.call("button.refresh","press");
 await card.call("number.nonexistent","set_value",{value:3});
 await card.call("number.center","fake");
 assert.deepEqual(calls,[["number","set_value",{value:2,entity_id:"number.center"}],["button","press",{entity_id:"button.refresh"}]]);
 assert.match(card._error,/Dienst nicht verfügbar/);
});

test("remote panel renders a real power button, source keys, mute and existing settings; events call HA",async()=>{
 class MockNode {
   constructor(tag,text=""){this.tagName=tag.toUpperCase();this.children=[];this._text=text;this.className="";this.listeners={};this.attributes={};this.classList={add:(c)=>{this.className+=" "+c;}};}
   append(...children){this.children.push(...children);}
   replaceChildren(...children){this.children=children;}
   setAttribute(key,val){this.attributes[key]=String(val);}
   addEventListener(event,fn){this.listeners[event]=fn;}
   get textContent(){return this._text+this.children.map(c=>c.textContent||"").join("");}
   set textContent(text){this._text=String(text);this.children=[];}
   find(predicate){if(predicate(this))return this;for(const c of this.children){const found=c.find?.(predicate);if(found)return found;}}
   querySelector(tag){return this.find(c=>c.tagName===tag.toUpperCase());}
 }
 global.document={createElement:tag=>new MockNode(tag),createTextNode:text=>new MockNode("#text",text)};
 const main=state("media_player.receiver","Wohnzimmer","on",{supported_features:128+256+4+8+2048+65536,source:"TV",source_list:["TV","Game"],volume_level:.35,is_volume_muted:false,sound_mode:"MOVIE",sound_mode_list:["MOVIE","MUSIC"]});
 const card=Object.create(DenonAvrPanel.prototype);
 const all={...states,[main.entity_id]:main};
 Object.assign(card,{_hass:{states:all,services:{media_player:{select_source:{},volume_set:{},volume_mute:{},turn_off:{}}},callService:async(...a)=>calls.push(a)},_registryStatus:"ready",_entities:entities,_devices:devices,_config:{entity:main.entity_id},_selected:"",_error:"",_busy:false,shadowRoot:new MockNode("root")});
 const calls=[];
 card.render();
 assert.match(card.shadowRoot.textContent,/Fernbedienung/);
 assert.match(card.shadowRoot.textContent,/Receiver-Einstellungen/);
 assert.match(card.shadowRoot.textContent,/Center Volume/);
 assert.match(card.shadowRoot.textContent,/35 %/);
 const getButton=txt=>card.shadowRoot.find(x=>x.tagName==="BUTTON"&&x.textContent===txt);
 assert.ok(getButton("Game"));
 await getButton("Game").listeners.click();
 await getButton("VOL +").listeners.click();
 await getButton("MUTE").listeners.click();
 assert.deepEqual(calls,[
   ["media_player","select_source",{source:"Game",entity_id:main.entity_id}],
   ["media_player","volume_set",{volume_level:.37,entity_id:main.entity_id}],
   ["media_player","volume_mute",{is_volume_muted:true,entity_id:main.entity_id}]
 ]);
 assert.ok(card.shadowRoot.find(x=>x.attributes["aria-label"]==="Receiver ausschalten"));
});
