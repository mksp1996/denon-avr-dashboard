const test = require("node:test");
const assert = require("node:assert/strict");
global.HTMLElement=class {};
global.customElements={get:()=>undefined,define:()=>{}};
global.window={};
const {candidates,related,group,available,feature,menuRemote,DenonAvrPanel}=require("../custom_components/denon_avr_dashboard/remote-panel.js");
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
test("Denon AVR Plus discovers its own enabled direct child settings only",()=>{
 const main="media_player.plus";
 const sample=Object.fromEntries([
  state(main,"Receiver"),
  state("number.renamed","Bass"),
  state("select.audyssey","MultEQ"),
  state("select.zone2","Zone 2 Quick Select"),
  state("switch.disabled","Disabled"),
  state("switch.hidden","Hidden"),
  state("number.other_platform","Different integration"),
  state("number.grandchild","Nested child"),
  state("number.other_receiver","Other receiver"),
  state("number.manual","Manual extra"),
 ].map(s=>[s.entity_id,s]));
 const e=(entity_id,device_id,platform="denonavr_plus",disabled_by=null)=>({entity_id,device_id,platform,disabled_by});
 const registry=[e(main,"receiver"),e("number.renamed","audio"),e("select.audyssey","audio"),e("select.zone2","zone2"),
  e("switch.disabled","audio","denonavr_plus","user"),e("switch.hidden","audio"),e("number.other_platform","audio","another"),
  e("number.grandchild","nested"),e("number.other_receiver","other-audio"),e("number.missing","audio")];
 const devs=[{id:"receiver"},{id:"audio",via_device_id:"receiver"},{id:"zone2",via_device_id:"receiver"},
  {id:"nested",via_device_id:"audio"},{id:"other-audio",via_device_id:"other"}];
 const result=related(sample,registry,main,["number.renamed","number.manual"],["switch.hidden"],devs);
 assert.deepEqual(result.map(s=>s.entity_id),["number.renamed","select.audyssey","select.zone2","number.manual"]);
 assert.deepEqual(related(sample,registry,main,[],[],[]),[]);
 assert.deepEqual(related(sample,registry.map(e=>e.entity_id===main?{...e,platform:"denonavr"}:e),main,[],[],devs),[]);
});

test("groups representative settings",()=>{
 assert.equal(group(states["number.center"]),"speaker");
 assert.equal(group(states["select.audio"]),"sound");
 assert.equal(group(states["button.refresh"]),"sound");
 assert.equal(group(states["media_player.stream"]),"stream");
 assert.equal(group(state("number.sleep_timer","Sleep timer")),"system");
 assert.equal(group(state("number.bass","Bass")),"sound");
 assert.equal(group(state("number.treble","Höhen")),"sound");
 assert.equal(group(state("switch.tone_control","Klangregelung")),"sound");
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

 // A child Zone 2 preset and player must not replace the primary remote controls.
 const mainPreset=state("select.main_quick_select","Main Quick Select","Main 1",{options:["Main 1","Main 2"]});
 const zonePreset=state("select.zone2_quick_select","Zone 2 Quick Select","Zone 2 A",{options:["Zone 2 A","Zone 2 B"]});
 const zonePlayer=state("media_player.zone2_heos","Zone 2 HEOS","on",{supported_features:16384});
 const bass=state("number.bass","Bass","0",{min:-6,max:6,step:1});
 const player={...main,attributes:{...main.attributes,supported_features:main.attributes.supported_features+16384,volume_db:-42.5,max_volume_db:10,media_title:"Main Track",media_artist:"Main Artist",entity_picture:"/api/media_player_proxy/media_player.receiver"}};
 const mainRemote=state("remote.main","AVR Menu","on"), zoneRemote=state("remote.zone2","Zone 2 Menu","on");
 const entries=[zonePreset,zonePlayer,bass,mainPreset,player,mainRemote,zoneRemote];
 const plusStates=Object.fromEntries(entries.map(s=>[s.entity_id,s]));
 const plusRegistry=entries.map(s=>({entity_id:s.entity_id,device_id:s===player||s===mainPreset||s===mainRemote?"receiver":s===bass?"audio":"zone2",platform:"denonavr_plus",disabled_by:null}));
 const mockedCalls=[];
 Object.assign(card,{_hass:{states:plusStates,services:{select:{select_option:{}},media_player:{media_play:{}},remote:{send_command:{}}},callService:async(...a)=>mockedCalls.push(a)},_registryStatus:"ready",_entities:plusRegistry,_devices:[{id:"receiver"},{id:"audio",via_device_id:"receiver"},{id:"zone2",via_device_id:"receiver"}],_config:{entity:player.entity_id,entities:[zonePreset.entity_id,zonePlayer.entity_id,zoneRemote.entity_id]},_signature:"",shadowRoot:new MockNode("root")});
 card.render();
 const hero=()=>card.shadowRoot.find(x=>x.className==="hero remote");
 const settings=()=>card.shadowRoot.find(x=>x.className==="config-area");
 const key=txt=>hero().find(x=>x.tagName==="BUTTON"&&x.textContent===txt);
 assert.match(settings().textContent,/Bass/);
 assert.match(settings().textContent,/Zone 2 Quick Select/);
 assert.match(settings().textContent,/Zone 2 HEOS/);
 assert.ok(key("Main 2"));
 assert.match(hero().textContent,/-42,5 dB/);
 assert.match(hero().textContent,/Max\. 10 dB/);
 assert.match(hero().textContent,/Main TrackMain Artist/);
 assert.equal(hero().find(x=>x.tagName==="IMG").attributes.src,"/api/media_player_proxy/media_player.receiver");
 assert.ok(key("Setup"));
 await key("Setup").listeners.click();
 assert.equal(key("Zone 2 B"),undefined);
 await key("Main 2").listeners.click();
 await key("Play").listeners.click();
 assert.deepEqual(mockedCalls,[
  ["remote","send_command",{command:["setup_menu_on"],entity_id:mainRemote.entity_id}],
  ["select","select_option",{option:"Main 2",entity_id:mainPreset.entity_id}],
  ["media_player","media_play",{entity_id:player.entity_id}]
 ]);
 delete plusStates[mainPreset.entity_id];
 card._signature="";card.render();
 assert.equal(key("Zone 2 B"),undefined);
 assert.ok(key("Play"));
 card._hass.services.remote={};card._signature="";card.render();assert.equal(key("Setup"),undefined);
 card._hass.services.remote={send_command:{}};plusStates[mainRemote.entity_id].state="off";card._signature="";card.render();assert.equal(key("Setup"),undefined);
 player.attributes.volume_db=null;player.attributes.entity_picture="//example.com/x";card._signature="";card.render();assert.match(hero().textContent,/35 %/);assert.equal(hero().find(x=>x.tagName==="IMG"),undefined);
});

test("menu requires exactly one available same-device Denon AVR Plus remote",()=>{
 const mp="media_player.main",rem="remote.main",child="remote.child";
 const states={ [mp]:state(mp,"AVR","on"),[rem]:state(rem,"Main remote","on"),[child]:state(child,"Child remote","on")};
 const entities=[{entity_id:mp,device_id:"main",platform:"denonavr_plus"},{entity_id:rem,device_id:"main",platform:"denonavr_plus"},{entity_id:child,device_id:"child",platform:"denonavr_plus"}];
 const devices=[{id:"main"},{id:"child",via_device_id:"main"}];
 assert.equal(menuRemote(states,entities,devices,mp),rem);
 assert.equal(menuRemote(states,entities,devices,mp,[rem]),null);
 assert.equal(menuRemote(states,entities,[],mp),null);
 assert.equal(menuRemote(states,entities.map(e=>e.entity_id===rem?{...e,disabled_by:"user"}:e),devices,mp),null);
 assert.equal(menuRemote(states,entities.map(e=>e.entity_id===child?{...e,device_id:"main"}:e),devices,mp),null);
 states[mp].state="off";assert.equal(menuRemote(states,entities,devices,mp),null);
});
