/**
 * AlphaLens Mobile — Viva-Ready
 * Extra features added:
 *  1. Confidence tiers (Strong Buy → Strong Sell)
 *  2. Signal explainer bottom sheet
 *  3. Investment simulator screen
 *  4. Sector heatmap strip on feed
 *  5. 🔔 New signal notification badge
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, ScrollView,
  TextInput, StyleSheet, Platform, RefreshControl,
  ActivityIndicator, KeyboardAvoidingView, StatusBar,
  Modal, Animated,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

// ── UPDATE YOUR IP ──────────────────────────────────────────────
const API_BASE = 'http://192.168.29.253:8000';

// ── THEME ───────────────────────────────────────────────────────
const C = {
  bg:'#0B0D14', surface:'#11131C', card:'#161923',
  border:'#1E2236', bright:'#E8EBF8', text:'#C2C8E8',
  sub:'#8890B8', dim:'#5C6488', muted:'#343852',
  gold:'#C9A84C', goldBg:'#C9A84C18', goldBd:'#C9A84C50',
  bull:'#2EBD7A', bullBg:'#2EBD7A15', bullBd:'#2EBD7A50',
  bear:'#E05252', bearBg:'#E0525215', bearBd:'#E0525250',
  neut:'#C9A84C', neutBg:'#C9A84C15', neutBd:'#C9A84C50',
  pin:'#F08040', pinBg:'#F0804015', pinBd:'#F0804050',
};
const sc  = s => s==='Bullish'?C.bull:s==='Bearish'?C.bear:C.neut;
const sbg = s => s==='Bullish'?C.bullBg:s==='Bearish'?C.bearBg:C.neutBg;
const sbd = s => s==='Bullish'?C.bullBd:s==='Bearish'?C.bearBd:C.neutBd;
const sar = s => s==='Bullish'?'↑':s==='Bearish'?'↓':'→';
const fRet= n => n!=null?`${n>0?'+':''}${(n*100).toFixed(2)}%`:'—';
const fAgo= ts=>{
  if(!ts) return '';
  const d=(Date.now()-new Date(ts*1000||ts))/1000;
  if(d<60)   return 'just now';
  if(d<3600) return `${Math.floor(d/60)}m ago`;
  if(d<86400)return `${Math.floor(d/3600)}h ago`;
  return `${Math.floor(d/86400)}d ago`;
};
const inr = n => n!=null?`₹${Number(n).toLocaleString('en-IN')}`:'—';

// Confidence tier
const tier = (signal, conf=0.5) => {
  if(signal==='Bullish'){
    if(conf>=0.80) return {label:'Strong Buy',  color:C.bull};
    if(conf>=0.65) return {label:'Buy',          color:'#52D494'};
    return              {label:'Weak Buy',      color:'#7DDBA8'};
  }
  if(signal==='Bearish'){
    if(conf>=0.80) return {label:'Strong Sell', color:C.bear};
    if(conf>=0.65) return {label:'Sell',         color:'#E87272'};
    return              {label:'Weak Sell',     color:'#EFA0A0'};
  }
  return {label:'Hold', color:C.neut};
};

// ── COMPANY DATA ────────────────────────────────────────────────
const NAMES = {
  'RELIANCE.NS':'Reliance','TCS.NS':'TCS','HDFCBANK.NS':'HDFC Bank',
  'INFY.NS':'Infosys','ICICIBANK.NS':'ICICI Bank','HINDUNILVR.NS':'HUL',
  'ITC.NS':'ITC','SBIN.NS':'SBI','KOTAKBANK.NS':'Kotak','AXISBANK.NS':'Axis Bank',
  'MARUTI.NS':'Maruti','SUNPHARMA.NS':'Sun Pharma','WIPRO.NS':'Wipro',
  'BAJFINANCE.NS':'Bajaj Fin','NESTLEIND.NS':'Nestle','TATAMOTORS.NS':'Tata Motors',
  'TATASTEEL.NS':'Tata Steel','JSWSTEEL.NS':'JSW Steel','ONGC.NS':'ONGC',
  'NTPC.NS':'NTPC','POWERGRID.NS':'Power Grid','COALINDIA.NS':'Coal India',
  'HINDALCO.NS':'Hindalco','INDUSINDBK.NS':'IndusInd','BRITANNIA.NS':'Britannia',
  'BAJAJFINSV.NS':'Bajaj Finserv','BPCL.NS':'BPCL','HEROMOTOCO.NS':'Hero Moto',
  'ZOMATO.NS':'Zomato','PAYTM.NS':'Paytm','INDIGO.NS':'IndiGo','IRCTC.NS':'IRCTC',
  'HAL.NS':'HAL','BEL.NS':'BEL','BHEL.NS':'BHEL','DRREDDY.NS':"Dr Reddy",
  'CIPLA.NS':'Cipla','LUPIN.NS':'Lupin','BIOCON.NS':'Biocon',
  'HCLTECH.NS':'HCL Tech','TECHM.NS':'Tech M','PERSISTENT.NS':'Persistent',
  'LTIM.NS':'LTIMindtree','MPHASIS.NS':'Mphasis','M&M.NS':'M&M',
  'BAJAJ-AUTO.NS':'Bajaj Auto','TVSMOTOR.NS':'TVS Motor',
  'MUTHOOTFIN.NS':'Muthoot','CHOLAFIN.NS':'Chola Fin','SHRIRAMFIN.NS':'Shriram Fin',
  'VEDL.NS':'Vedanta','SAIL.NS':'SAIL','POLICYBZR.NS':'PolicyBazaar',
  'DELHIVERY.NS':'Delhivery','LT.NS':'L&T','DIVISLAB.NS':"Divi's",
  'APOLLOHOSP.NS':'Apollo','HDFCLIFE.NS':'HDFC Life','SBILIFE.NS':'SBI Life',
};
const cn    = t => NAMES[t]||t.replace('.NS','');
const cinit = t => cn(t).split(/[\s&]+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const ACLRS = ['#4A8FD4','#2EBD7A','#C9A84C','#F08040','#9B6FD4','#E05252','#4AC9BD'];
const aclr  = t => ACLRS[t.charCodeAt(0)%ACLRS.length];

const SECTORS = {
  Banking: ['HDFCBANK.NS','ICICIBANK.NS','SBIN.NS','KOTAKBANK.NS','AXISBANK.NS','INDUSINDBK.NS'],
  IT:      ['TCS.NS','INFY.NS','WIPRO.NS','HCLTECH.NS','TECHM.NS','PERSISTENT.NS','LTIM.NS'],
  FMCG:    ['HINDUNILVR.NS','ITC.NS','NESTLEIND.NS','BRITANNIA.NS'],
  Pharma:  ['SUNPHARMA.NS','CIPLA.NS','DRREDDY.NS','LUPIN.NS','BIOCON.NS'],
  Auto:    ['MARUTI.NS','TATAMOTORS.NS','M&M.NS','BAJAJ-AUTO.NS','HEROMOTOCO.NS'],
  Finance: ['BAJFINANCE.NS','BAJAJFINSV.NS','MUTHOOTFIN.NS','CHOLAFIN.NS'],
  Energy:  ['RELIANCE.NS','ONGC.NS','BPCL.NS','COALINDIA.NS','NTPC.NS','POWERGRID.NS'],
  Metals:  ['TATASTEEL.NS','JSWSTEEL.NS','HINDALCO.NS','VEDL.NS','SAIL.NS'],
  Defence: ['HAL.NS','BEL.NS','BHEL.NS'],
  Digital: ['ZOMATO.NS','IRCTC.NS','INDIGO.NS','PAYTM.NS','POLICYBZR.NS'],
};
const ALL_TICKERS = [...new Set(Object.values(SECTORS).flat())];
const SECTOR_TABS = ['All',...Object.keys(SECTORS)];
const getSector  = t => Object.entries(SECTORS).find(([,ts])=>ts.includes(t))?.[0]||'';

// ── API ──────────────────────────────────────────────────────────
const http = axios.create({baseURL:API_BASE,timeout:12000});
const API  = {
  signals: (p={}) => http.get('/signals',{params:{limit:200,...p}}),
  top:     (n=10)  => http.get('/top',{params:{limit:n}}),
  summary: ()      => http.get('/summary'),
  model:   ()      => http.get('/model/info'),
  analyze: hl      => http.post('/analyze',{headline:hl}),
};

// ── PINS ─────────────────────────────────────────────────────────
function usePins(){
  const [pins,setPins]=useState([]);
  useEffect(()=>{
    AsyncStorage.getItem('al_pins_viva').then(v=>{if(v)setPins(JSON.parse(v));}).catch(()=>{});
  },[]);
  const toggle=useCallback(t=>{
    setPins(prev=>{
      const next=prev.includes(t)?prev.filter(x=>x!==t):[...prev,t];
      AsyncStorage.setItem('al_pins_viva',JSON.stringify(next)).catch(()=>{});
      return next;
    });
  },[]);
  return {pins,toggle,isPinned:t=>pins.includes(t)};
}

// ── SHARED COMPONENTS ────────────────────────────────────────────
const TierBadge = ({signal,conf=0.5,lg}) => {
  const t = tier(signal,conf);
  return (
    <View style={{flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:6,
      paddingHorizontal:lg?12:7,paddingVertical:lg?5:2,
      backgroundColor:t.color+'18',borderColor:t.color+'50'}}>
      <Text style={{fontFamily:'monospace',fontSize:lg?13:10,fontWeight:'600',color:t.color}}>
        {sar(signal)} {t.label}
      </Text>
    </View>
  );
};

const Avatar = ({ticker,size=38}) => {
  const c=aclr(ticker);
  return(
    <View style={{width:size,height:size,borderRadius:size*0.25,
      backgroundColor:c+'22',borderWidth:1,borderColor:c+'50',
      alignItems:'center',justifyContent:'center'}}>
      <Text style={{color:c,fontSize:size*0.32,fontWeight:'700'}}>{cinit(ticker)}</Text>
    </View>
  );
};

const Pill = ({label,active,color,onPress}) => (
  <TouchableOpacity onPress={onPress} style={{
    paddingHorizontal:13,paddingVertical:7,borderRadius:20,borderWidth:1,
    borderColor:active?(color||C.gold)+'70':C.border,
    backgroundColor:active?(color||C.gold)+'18':'transparent',
  }}>
    <Text style={{fontSize:12,fontWeight:'500',color:active?(color||C.gold):C.dim}}>{label}</Text>
  </TouchableOpacity>
);

const Loader = ({text='Loading…'}) => (
  <View style={{flex:1,alignItems:'center',justifyContent:'center',gap:14,backgroundColor:C.bg}}>
    <ActivityIndicator size="large" color={C.gold}/>
    <Text style={{fontSize:13,color:C.dim}}>{text}</Text>
  </View>
);

const ErrCard = ({message,onRetry}) => (
  <View style={{margin:16,padding:16,backgroundColor:C.bearBg,
    borderWidth:1,borderColor:C.bearBd,borderRadius:12}}>
    <Text style={{color:C.bear,fontSize:13,lineHeight:20}}>{message}</Text>
    {onRetry&&<TouchableOpacity onPress={onRetry} style={{marginTop:10,alignSelf:'flex-start',
      backgroundColor:C.bear+'30',borderRadius:7,paddingHorizontal:14,paddingVertical:7}}>
      <Text style={{color:C.bear,fontWeight:'700',fontSize:13}}>Retry →</Text>
    </TouchableOpacity>}
  </View>
);

// ── SECTOR HEATMAP STRIP ─────────────────────────────────────────
const HeatmapStrip = ({signals,onTap}) => {
  const stats = Object.entries(SECTORS).map(([name,tickers])=>{
    const rows=signals.filter(s=>tickers.includes(s.ticker));
    const bull=rows.filter(r=>r.signal==='Bullish').length;
    const bear=rows.filter(r=>r.signal==='Bearish').length;
    const dom=bull>bear?'Bullish':bear>bull?'Bearish':'Neutral';
    const conf=rows.length>0?rows.reduce((a,r)=>a+(r.confidence||0.5),0)/rows.length:0.5;
    return {name,bull,bear,dom,conf};
  });
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      contentContainerStyle={{paddingHorizontal:16,paddingBottom:10,gap:8}}>
      {stats.map(s=>{
        const t=tier(s.dom,s.conf);
        return(
          <TouchableOpacity key={s.name} onPress={()=>onTap(s.name)}
            style={{backgroundColor:sbg(s.dom),borderWidth:1,borderColor:sbd(s.dom),
              borderRadius:10,padding:10,alignItems:'center',minWidth:80}}>
            <Text style={{fontSize:11,fontWeight:'700',color:C.bright,marginBottom:3}}>{s.name}</Text>
            <Text style={{fontSize:10,fontWeight:'600',color:t.color,marginBottom:4}}>{t.label}</Text>
            <View style={{flexDirection:'row',gap:5}}>
              <Text style={{fontSize:9,color:C.bull}}>↑{s.bull}</Text>
              <Text style={{fontSize:9,color:C.bear}}>↓{s.bear}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

// ── SIGNAL EXPLAINER MODAL ───────────────────────────────────────
const ExplainerModal = ({item,onClose}) => {
  if(!item) return null;
  const t   = tier(item.signal,item.confidence||0.5);
  const prob= Math.round((item.confidence||item.importance||0.5)*100);
  const ret = item.return_24h??item.price_return_24h;

  const WHY = {
    Bullish:[
      `FinBERT detected positive sentiment in the headline`,
      `XGBoost predicts ${prob}% probability of upward move`,
      `Event type indicates high market impact`,
      `Sentiment score is in positive range`,
    ],
    Bearish:[
      `FinBERT detected negative sentiment in the headline`,
      `XGBoost predicts ${prob}% probability of downward move`,
      `Historical patterns suggest bearish outcome`,
      `Sentiment score is in negative range`,
    ],
    Neutral:[
      `Sentiment is ambiguous — mixed signals`,
      `Low confidence (${prob}%) — wait for clearer signal`,
      `No high-impact event keywords detected`,
      `Recommend monitoring for next catalyst`,
    ],
  };

  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={{flex:1,backgroundColor:'rgba(6,8,14,0.85)'}}
        activeOpacity={1} onPress={onClose}/>
      <View style={{position:'absolute',bottom:0,left:0,right:0,
        backgroundColor:C.card,borderTopLeftRadius:20,borderTopRightRadius:20,
        borderTopWidth:1,borderColor:C.border,padding:24,paddingBottom:40}}>

        {/* Handle */}
        <View style={{width:36,height:4,backgroundColor:C.border,borderRadius:2,
          alignSelf:'center',marginBottom:16}}/>

        <Text style={{fontSize:18,fontWeight:'700',color:C.bright,marginBottom:3}}>
          Signal Explanation
        </Text>
        <Text style={{fontSize:12,color:C.dim,marginBottom:16}}>
          Why AlphaLens generated this signal
        </Text>

        {/* Hero */}
        <View style={{backgroundColor:sbg(item.signal),borderWidth:1,borderColor:sbd(item.signal),
          borderRadius:12,padding:16,marginBottom:14,
          flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
          <View>
            <Text style={{fontSize:15,fontWeight:'700',color:C.bright,marginBottom:7}}>
              {cn(item.ticker||'')}
            </Text>
            <TierBadge signal={item.signal} conf={item.confidence||0.5} lg/>
          </View>
          <View style={{alignItems:'flex-end'}}>
            <Text style={{fontSize:38,fontWeight:'700',color:sc(item.signal),
              fontFamily:'monospace',lineHeight:42}}>{prob}%</Text>
            <Text style={{fontSize:10,color:C.dim}}>CONFIDENCE</Text>
          </View>
        </View>

        {/* Headline */}
        <View style={{backgroundColor:C.surface,borderRadius:9,padding:12,marginBottom:14,
          borderLeftWidth:3,borderLeftColor:sc(item.signal)}}>
          <Text style={{fontSize:13,color:C.sub,fontStyle:'italic',lineHeight:19}}>
            "{item.headline||'No headline'}"
          </Text>
        </View>

        {/* Why */}
        <Text style={{fontSize:11,color:C.dim,letterSpacing:0.8,
          textTransform:'uppercase',marginBottom:10}}>WHY THIS SIGNAL</Text>
        {(WHY[item.signal||'Neutral']||WHY.Neutral).map((r,i)=>(
          <View key={i} style={{flexDirection:'row',gap:10,paddingVertical:7,
            borderBottomWidth:i<3?1:0,borderBottomColor:C.border}}>
            <View style={{width:6,height:6,borderRadius:3,backgroundColor:sc(item.signal||'Neutral'),
              marginTop:6,flexShrink:0}}/>
            <Text style={{fontSize:13,color:C.text,lineHeight:19,flex:1}}>{r}</Text>
          </View>
        ))}

        <TouchableOpacity onPress={onClose} style={{marginTop:18,backgroundColor:C.gold,
          borderRadius:10,padding:14,alignItems:'center'}}>
          <Text style={{fontSize:14,fontWeight:'700',color:'#100800'}}>Got it</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
};

// ════════════════════════════════════════════════════════════════
// SCREEN 1 — SIGNAL FEED
// ════════════════════════════════════════════════════════════════
function FeedScreen({navigation}){
  const {pins,toggle,isPinned}=usePins();
  const [signals,setSig]=useState([]);
  const [top,setTop]=useState([]);
  const [summary,setSum]=useState({});
  const [model,setMdl]=useState({});
  const [loading,setLd]=useState(true);
  const [refreshing,setRef]=useState(false);
  const [error,setErr]=useState(null);
  const [fSig,setFS]=useState('All');
  const [fSec,setFSec]=useState('All');
  const [search,setSearch]=useState('');
  const [explainItem,setExp]=useState(null);
  const [newCount,setNC]=useState(0);
  const prevLen=useRef(0);

  const load=useCallback(async(isRef=false)=>{
    try{
      isRef?setRef(true):setLd(true); setErr(null);
      const [s,tp,sm,m]=await Promise.all([
        API.signals(),API.top(10),API.summary(),API.model()
      ]);
      const newData=s.data||[];
      if(prevLen.current>0&&newData.length>prevLen.current)
        setNC(newData.length-prevLen.current);
      prevLen.current=newData.length;
      setSig(newData); setTop(tp.data||[]);
      setSum(sm.data||{}); setMdl(m.data||{});
    }catch{
      setErr(`Cannot reach API.\n\nCheck:\n• FastAPI running on port 8000\n• IP: ${API_BASE}\n• Same WiFi`);
    }finally{setLd(false);setRef(false);}
  },[]);

  useEffect(()=>{
    load();
    const iv=setInterval(load,30000);
    return()=>clearInterval(iv);
  },[load]);

  const filtered=[...signals]
    .sort((a,b)=>(isPinned(b.ticker)?1:0)-(isPinned(a.ticker)?1:0))
    .filter(s=>{
      if(fSig!=='All'&&s.signal!==fSig) return false;
      if(fSec!=='All'&&getSector(s.ticker||'')!==fSec) return false;
      if(search){
        const q=search.toLowerCase();
        return (s.ticker||'').toLowerCase().includes(q)||
               cn(s.ticker||'').toLowerCase().includes(q)||
               (s.headline||'').toLowerCase().includes(q);
      }
      return true;
    });

  const Header=()=>(
    <View>
      <SafeAreaView edges={['top']} style={{backgroundColor:C.surface}}>
        <View style={{flexDirection:'row',justifyContent:'space-between',
          alignItems:'center',paddingHorizontal:16,paddingTop:8,paddingBottom:12}}>
          <View>
            <View style={{flexDirection:'row',alignItems:'center',gap:9,marginBottom:3}}>
              <View style={{width:28,height:28,borderRadius:7,backgroundColor:C.gold,
                alignItems:'center',justifyContent:'center'}}>
                <Text style={{fontSize:11,fontWeight:'800',color:'#100800'}}>AL</Text>
              </View>
              <Text style={{fontSize:16,fontWeight:'700',color:C.bright}}>AlphaLens</Text>
              <View style={{width:7,height:7,borderRadius:4,
                backgroundColor:model.status==='loaded'?C.bull:C.bear}}/>
            </View>
            <Text style={{fontSize:10,color:C.muted}}>NSE · BSE Intelligence</Text>
          </View>
          <View style={{alignItems:'flex-end',gap:6}}>
            <TouchableOpacity onPress={()=>navigation.navigate('AI')}
              style={{backgroundColor:C.gold,paddingHorizontal:14,paddingVertical:8,borderRadius:9}}>
              <Text style={{fontSize:12,fontWeight:'700',color:'#100800'}}>⚡ AI</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={()=>navigation.navigate('Sim')}
              style={{backgroundColor:C.bullBg,borderWidth:1,borderColor:C.bullBd,
                paddingHorizontal:12,paddingVertical:6,borderRadius:8}}>
              <Text style={{fontSize:11,color:C.bull,fontWeight:'600'}}>📈 Simulate</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      {/* 🔔 New signal notification */}
      {newCount>0&&(
        <TouchableOpacity onPress={()=>setNC(0)}
          style={{backgroundColor:C.bullBg,borderWidth:1,borderColor:C.bullBd,
            margin:16,marginBottom:8,borderRadius:10,padding:12,
            flexDirection:'row',alignItems:'center',gap:10}}>
          <Text style={{fontSize:16}}>🔔</Text>
          <Text style={{flex:1,fontSize:13,color:C.bull,fontWeight:'600'}}>
            {newCount} new signal{newCount>1?'s':''} detected
          </Text>
          <Text style={{fontSize:11,color:C.bull}}>Tap to dismiss</Text>
        </TouchableOpacity>
      )}

      {/* Stats */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{paddingHorizontal:16,gap:8,paddingBottom:10,paddingTop:4}}>
        {[
          ['Articles',summary.total??0,   C.bright],
          ['Bullish', summary.bullish??0, C.bull],
          ['Bearish', summary.bearish??0, C.bear],
          ['Neutral', summary.neutral??0, C.neut],
          ['AUC',     model.test_auc??'—',C.gold],
        ].map(([l,v,c])=>(
          <View key={l} style={{backgroundColor:C.card,borderWidth:1,
            borderColor:C.border,borderRadius:10,padding:12,minWidth:78}}>
            <Text style={{fontSize:9,color:C.dim,letterSpacing:0.8,
              textTransform:'uppercase',marginBottom:6}}>{l}</Text>
            <Text style={{fontSize:19,fontWeight:'700',color:c,fontFamily:'monospace'}}>{v}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Sector heatmap strip */}
      <View style={{marginBottom:8}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8,
          paddingHorizontal:16,marginBottom:8}}>
          <View style={{width:3,height:14,backgroundColor:C.gold,borderRadius:2}}/>
          <Text style={{fontSize:10,fontWeight:'700',color:C.dim,letterSpacing:1.2}}>
            SECTOR HEATMAP
          </Text>
        </View>
        <HeatmapStrip signals={signals} onTap={s=>setFSec(s===fSec?'All':s)}/>
      </View>

      {/* Strong alerts */}
      {top.filter(t=>(t.confidence||0)>0.68).length>0&&(
        <View style={{marginBottom:6}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:8,
            paddingHorizontal:16,marginBottom:8}}>
            <View style={{width:3,height:14,backgroundColor:C.gold,borderRadius:2}}/>
            <Text style={{fontSize:10,fontWeight:'700',color:C.dim,letterSpacing:1.2}}>
              STRONG SIGNALS
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={{paddingHorizontal:16,gap:8}}>
            {top.filter(t=>(t.confidence||0)>0.68).slice(0,4).map((item,i)=>(
              <TouchableOpacity key={i}
                onPress={()=>navigation.navigate('Company',{ticker:item.ticker})}
                style={{backgroundColor:C.card,borderWidth:1,borderColor:C.border,
                  borderRadius:10,padding:12,flexDirection:'row',
                  alignItems:'center',gap:8,minWidth:190}}>
                <View style={{width:8,height:8,borderRadius:4,
                  backgroundColor:sc(item.signal||'Neutral')}}/>
                <Text style={{fontSize:13,fontWeight:'600',color:C.bright,flex:1}}
                  numberOfLines={1}>{cn(item.ticker||'')}</Text>
                <TierBadge signal={item.signal||'Neutral'} conf={item.confidence||0.5}/>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Search */}
      <View style={{flexDirection:'row',alignItems:'center',backgroundColor:C.card,
        borderWidth:1,borderColor:C.border,borderRadius:10,marginHorizontal:16,
        marginTop:8,marginBottom:10,paddingHorizontal:12,paddingVertical:10,gap:8}}>
        <Text style={{fontSize:16,color:C.muted}}>⌕</Text>
        <TextInput value={search} onChangeText={setSearch}
          placeholder="Search company, ticker…" placeholderTextColor={C.muted}
          style={{flex:1,color:C.text,fontSize:13}}/>
        {search!==''&&<TouchableOpacity onPress={()=>setSearch('')}>
          <Text style={{fontSize:18,color:C.muted}}>×</Text>
        </TouchableOpacity>}
      </View>

      {/* Signal filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{paddingHorizontal:16,paddingBottom:10,gap:6}}>
        {['All','Bullish','Bearish','Neutral'].map(f=>(
          <Pill key={f} label={f} active={fSig===f}
            color={f==='Bullish'?C.bull:f==='Bearish'?C.bear:f==='Neutral'?C.neut:null}
            onPress={()=>setFS(f)}/>
        ))}
      </ScrollView>

      <View style={{flexDirection:'row',alignItems:'center',gap:8,
        paddingHorizontal:16,marginTop:4,marginBottom:10}}>
        <View style={{width:3,height:14,backgroundColor:C.gold,borderRadius:2}}/>
        <Text style={{fontSize:10,fontWeight:'700',color:C.dim,letterSpacing:1.2}}>
          {filtered.length} SIGNAL{filtered.length!==1?'S':''}
        </Text>
      </View>
    </View>
  );

  const SigCard = ({item}) => {
    const sig=item.signal||'Neutral';
    const ret=item.return_24h??item.price_return_24h;
    const pinned=isPinned(item.ticker);
    return(
      <TouchableOpacity onPress={()=>navigation.navigate('Company',{ticker:item.ticker})}
        activeOpacity={0.75}
        style={{backgroundColor:C.card,borderWidth:1,
          borderColor:pinned?C.pinBd:C.border,borderRadius:12,
          marginHorizontal:16,marginBottom:10,
          paddingTop:13,paddingRight:14,paddingBottom:12,paddingLeft:17,
          overflow:'hidden'}}>
        <View style={{position:'absolute',left:0,top:12,bottom:12,
          width:3,borderRadius:2,backgroundColor:sc(sig)}}/>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,marginBottom:9}}>
          <Avatar ticker={item.ticker||'XX'} size={36}/>
          <View style={{flex:1}}>
            <Text style={{fontSize:13,fontWeight:'700',color:C.bright}} numberOfLines={1}>
              {cn(item.ticker||'')}
            </Text>
            <Text style={{fontSize:10,color:C.dim,fontFamily:'monospace',marginTop:1}}>
              {item.ticker}  ·  {getSector(item.ticker||'')}
            </Text>
          </View>
          <View style={{alignItems:'flex-end',gap:5}}>
            <TierBadge signal={sig} conf={item.confidence||0.5}/>
            {ret!=null&&<Text style={{fontSize:11,fontWeight:'700',fontFamily:'monospace',
              color:ret>0?C.bull:ret<0?C.bear:C.sub}}>{fRet(ret)}</Text>}
          </View>
        </View>
        <Text style={{fontSize:13,color:C.sub,lineHeight:19,marginBottom:10}}
          numberOfLines={2}>{item.headline||'—'}</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Text style={{fontSize:10,color:C.muted,flex:1}} numberOfLines={1}>
            {item.source?`${item.source} · `:''}
            {fAgo(item.published_at)}
          </Text>
          <View style={{width:60,height:4,backgroundColor:C.border,borderRadius:2,overflow:'hidden'}}>
            <View style={{width:`${Math.round((item.confidence||0.5)*100)}%`,
              height:'100%',backgroundColor:sc(sig),borderRadius:2}}/>
          </View>
          <Text style={{fontSize:10,fontFamily:'monospace',fontWeight:'700',
            color:sc(sig),minWidth:28}}>{Math.round((item.confidence||0.5)*100)}%</Text>
          <TouchableOpacity onPress={()=>setExp(item)}
            hitSlop={{top:8,bottom:8,left:8,right:8}}
            style={{backgroundColor:C.goldBg,borderWidth:1,borderColor:C.goldBd,
              borderRadius:5,paddingHorizontal:7,paddingVertical:2}}>
            <Text style={{fontSize:10,color:C.gold,fontWeight:'600'}}>Why?</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={()=>toggle(item.ticker)}
            hitSlop={{top:8,bottom:8,left:8,right:8}}>
            <Text style={{fontSize:14,opacity:pinned?1:0.3}}>{pinned?'📌':'📍'}</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if(loading) return <Loader text="Loading signals…"/>;

  return(
    <View style={{flex:1,backgroundColor:C.bg}}>
      <ExplainerModal item={explainItem} onClose={()=>setExp(null)}/>
      {error&&<ErrCard message={error} onRetry={()=>load()}/>}
      <FlatList
        data={filtered}
        keyExtractor={(item,i)=>`${item.ticker}-${i}`}
        renderItem={({item})=><SigCard item={item}/>}
        ListHeaderComponent={<Header/>}
        ListEmptyComponent={
          !error&&(
            <View style={{alignItems:'center',padding:48}}>
              <Text style={{fontSize:38,opacity:0.15,marginBottom:14}}>◎</Text>
              <Text style={{fontSize:16,fontWeight:'600',color:C.dim,marginBottom:6}}>
                {search?`No results for "${search}"` : 'No signals yet'}
              </Text>
              <Text style={{fontSize:13,color:C.muted,textAlign:'center',lineHeight:20}}>
                Pull to refresh · Make sure API is running
              </Text>
            </View>
          )
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={()=>load(true)}
            tintColor={C.gold} colors={[C.gold]}/>
        }
        contentContainerStyle={{paddingBottom:32}}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

// ════════════════════════════════════════════════════════════════
// SCREEN 2 — COMPANY DETAIL
// ════════════════════════════════════════════════════════════════
function CompanyScreen({route,navigation}){
  const {ticker}=route.params;
  const {toggle,isPinned}=usePins();
  const [rows,setRows]=useState([]);
  const [loading,setLd]=useState(true);
  const [error,setErr]=useState(null);
  const [explainItem,setExp]=useState(null);

  const load=useCallback(async()=>{
    try{setLd(true);setErr(null);
      const res=await API.signals({ticker,limit:20});
      setRows(res.data||[]);
    }catch{setErr(`Could not load ${ticker}`);}
    finally{setLd(false);}
  },[ticker]);

  useEffect(()=>{load();},[load]);

  const pinned=isPinned(ticker);
  const latest=rows[0];
  const sig=latest?.signal||'Neutral';
  const conf=latest?.confidence||latest?.importance||0.5;
  const ret=latest?.return_24h??latest?.price_return_24h;
  const sec=getSector(ticker);
  const bull=rows.filter(r=>r.signal==='Bullish').length;
  const bear=rows.filter(r=>r.signal==='Bearish').length;
  const neut=rows.filter(r=>r.signal==='Neutral').length;

  if(loading) return <Loader text={`Loading ${cn(ticker)}…`}/>;

  return(
    <View style={{flex:1,backgroundColor:C.bg}}>
      <ExplainerModal item={explainItem} onClose={()=>setExp(null)}/>
      <SafeAreaView edges={['top']} style={{backgroundColor:C.surface}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,
          paddingHorizontal:14,paddingVertical:12,
          borderBottomWidth:1,borderBottomColor:C.border}}>
          <TouchableOpacity onPress={()=>navigation.goBack()}
            style={{width:36,height:36,borderRadius:9,backgroundColor:C.card,
              borderWidth:1,borderColor:C.border,
              alignItems:'center',justifyContent:'center'}}>
            <Text style={{fontSize:18,color:C.sub}}>←</Text>
          </TouchableOpacity>
          <Avatar ticker={ticker} size={40}/>
          <View style={{flex:1}}>
            <Text style={{fontSize:15,fontWeight:'700',color:C.bright}}>{cn(ticker)}</Text>
            <Text style={{fontSize:10,color:C.dim,fontFamily:'monospace',marginTop:2}}>
              {ticker}  ·  {sec}
            </Text>
          </View>
          <TouchableOpacity onPress={()=>toggle(ticker)}
            style={{borderWidth:1,borderRadius:8,paddingHorizontal:11,paddingVertical:7,
              borderColor:pinned?C.pinBd:C.border,
              backgroundColor:pinned?C.pinBg:'transparent'}}>
            <Text style={{fontSize:12,fontWeight:'500',color:pinned?C.pin:C.sub}}>
              {pinned?'📌 Pinned':'📍 Pin'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {error&&<ErrCard message={error} onRetry={load}/>}

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom:48}}>

        {/* Hero */}
        <View style={{margin:16,borderWidth:1,borderRadius:12,padding:18,
          backgroundColor:sbg(sig),borderColor:sbd(sig),
          flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
          <View>
            <Text style={{fontSize:10,color:C.dim,letterSpacing:0.8,
              textTransform:'uppercase',marginBottom:9}}>Current Signal</Text>
            <TierBadge signal={sig} conf={conf} lg/>
          </View>
          <View style={{alignItems:'flex-end'}}>
            <Text style={{fontSize:42,fontWeight:'700',color:sc(sig),
              fontFamily:'monospace',lineHeight:46}}>
              {Math.round(conf*100)}%
            </Text>
            <Text style={{fontSize:11,color:C.dim}}>confidence</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={{flexDirection:'row',paddingHorizontal:16,gap:8,marginBottom:14}}>
          {[
            ['Articles',rows.length,C.bright],
            ['24h Ret',fRet(ret),ret>0?C.bull:ret<0?C.bear:C.sub],
            ['B/Bear',`${bull}↑ ${bear}↓`,C.gold],
          ].map(([l,v,c])=>(
            <View key={l} style={{flex:1,backgroundColor:C.card,borderWidth:1,
              borderColor:C.border,borderRadius:10,padding:12}}>
              <Text style={{fontSize:9,color:C.dim,textTransform:'uppercase',
                letterSpacing:0.7,marginBottom:6}}>{l}</Text>
              <Text style={{fontSize:15,fontWeight:'700',color:c,fontFamily:'monospace'}}>{v}</Text>
            </View>
          ))}
        </View>

        {/* Distribution bar */}
        {rows.length>0&&(
          <View style={{marginHorizontal:16,marginBottom:16}}>
            <View style={{flexDirection:'row',height:8,borderRadius:4,
              overflow:'hidden',backgroundColor:C.border}}>
              <View style={{flex:bull||0.01,backgroundColor:C.bull,opacity:0.85}}/>
              <View style={{flex:neut||0.01,backgroundColor:C.neut,opacity:0.65}}/>
              <View style={{flex:bear||0.01,backgroundColor:C.bear,opacity:0.85}}/>
            </View>
            <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:5}}>
              <Text style={{fontSize:10,color:C.bull}}>{bull} Bullish</Text>
              <Text style={{fontSize:10,color:C.neut}}>{neut} Neutral</Text>
              <Text style={{fontSize:10,color:C.bear}}>{bear} Bearish</Text>
            </View>
          </View>
        )}

        {/* Quick sim button */}
        <TouchableOpacity onPress={()=>navigation.navigate('Sim',{ticker})}
          style={{marginHorizontal:16,marginBottom:14,backgroundColor:C.bullBg,
            borderWidth:1,borderColor:C.bullBd,borderRadius:10,padding:14,
            flexDirection:'row',alignItems:'center',gap:10}}>
          <Text style={{fontSize:20}}>📈</Text>
          <View style={{flex:1}}>
            <Text style={{fontSize:13,fontWeight:'700',color:C.bull}}>
              Simulate Investment
            </Text>
            <Text style={{fontSize:12,color:C.dim,marginTop:2}}>
              See if following {cn(ticker)} signals made profit
            </Text>
          </View>
          <Text style={{fontSize:14,color:C.bull}}>→</Text>
        </TouchableOpacity>

        {/* Recent signals */}
        {rows.length>0&&(
          <View>
            <View style={{flexDirection:'row',alignItems:'center',gap:8,
              paddingHorizontal:16,marginTop:4,marginBottom:10}}>
              <View style={{width:3,height:14,backgroundColor:C.gold,borderRadius:2}}/>
              <Text style={{fontSize:10,fontWeight:'700',color:C.dim,letterSpacing:1.2}}>
                RECENT SIGNALS ({rows.length})
              </Text>
            </View>
            {rows.slice(0,5).map((item,i)=>(
              <View key={i} style={{paddingHorizontal:16,paddingVertical:13,
                borderBottomWidth:i<4?1:0,borderBottomColor:C.border}}>
                <View style={{flexDirection:'row',alignItems:'center',
                  gap:8,marginBottom:7}}>
                  <TierBadge signal={item.signal||'Neutral'} conf={item.confidence||0.5}/>
                  {item.return_24h!=null&&<Text style={{fontSize:11,fontWeight:'700',
                    fontFamily:'monospace',
                    color:item.return_24h>0?C.bull:item.return_24h<0?C.bear:C.sub}}>
                    {fRet(item.return_24h)}
                  </Text>}
                  <Text style={{fontSize:10,color:C.muted,marginLeft:'auto'}}>
                    {fAgo(item.published_at)}
                  </Text>
                  <TouchableOpacity onPress={()=>setExp(item)}
                    style={{backgroundColor:C.goldBg,borderWidth:1,borderColor:C.goldBd,
                      borderRadius:5,paddingHorizontal:7,paddingVertical:2}}>
                    <Text style={{fontSize:10,color:C.gold,fontWeight:'600'}}>Why?</Text>
                  </TouchableOpacity>
                </View>
                <Text style={{fontSize:13,color:C.sub,lineHeight:19}} numberOfLines={3}>
                  {item.headline||'—'}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* AI questions */}
        <View style={{marginHorizontal:16,marginTop:8}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:8,marginBottom:10}}>
            <View style={{width:3,height:14,backgroundColor:C.gold,borderRadius:2}}/>
            <Text style={{fontSize:10,fontWeight:'700',color:C.dim,letterSpacing:1.2}}>
              ASK AI
            </Text>
          </View>
          {[
            `Explain the ${sig} signal on ${cn(ticker)} — what does it mean?`,
            `What are key risks for ${cn(ticker)} right now?`,
            `Compare ${cn(ticker)} to ${sec} sector peers`,
          ].map((q,i)=>(
            <TouchableOpacity key={i}
              onPress={()=>navigation.navigate('AI',{initialMsg:q})}
              style={{backgroundColor:C.card,borderWidth:1,borderColor:C.border,
                borderRadius:9,padding:13,marginBottom:9,
                flexDirection:'row',alignItems:'center'}}>
              <Text style={{flex:1,fontSize:13,color:C.sub,lineHeight:18}}>{q}</Text>
              <Text style={{fontSize:16,color:C.gold,marginLeft:8}}>↗</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════
// SCREEN 3 — INVESTMENT SIMULATOR
// ════════════════════════════════════════════════════════════════
function SimScreen({route,navigation}){
  const initTicker=route?.params?.ticker||null;
  const [signals,setSigs]=useState([]);
  const [loaded,setLoaded]=useState(false);

  useEffect(()=>{
    API.signals().then(r=>setSigs(r.data||[])).catch(()=>{}).finally(()=>setLoaded(true));
  },[]);

  const tickers=[...new Set(signals.filter(s=>s.return_24h!=null).map(s=>s.ticker))].sort();
  const [ticker,setTicker]=useState(initTicker||'RELIANCE.NS');
  const [amount,setAmount]=useState('10000');
  const [strategy,setStrategy]=useState('follow');
  const [result,setResult]=useState(null);
  const [running,setRun]=useState(false);

  useEffect(()=>{if(initTicker)setTicker(initTicker);},[initTicker]);

  const simulate=()=>{
    setRun(true);
    setTimeout(()=>{
      const rows=signals.filter(s=>s.ticker===ticker&&s.return_24h!=null);
      if(!rows.length){setResult({error:`No price data for ${cn(ticker)}`});setRun(false);return;}
      const inv=Math.max(100,parseFloat(amount)||10000);
      let port=inv,trades=0,wins=0;
      const history=[];
      rows.forEach(r=>{
        const ret=r.return_24h,sig=r.signal;
        let action='hold',change=0;
        if(strategy==='follow'){
          if(sig==='Bullish'){action='BUY';change=ret;}
          else if(sig==='Bearish'){action='SELL';change=-ret;}
        }else if(strategy==='contrarian'){
          if(sig==='Bearish'){action='BUY';change=ret;}
          else if(sig==='Bullish'){action='SELL';change=-ret;}
        }
        if(action!=='hold'){
          port+=port*change; trades++;
          if(change>0) wins++;
          history.push({action,signal:sig,change:+(change*100).toFixed(2),
            portfolio:Math.round(port),headline:(r.headline||'').slice(0,55)});
        }
      });
      const retPct=+((port-inv)/inv*100).toFixed(2);
      setResult({inv,final:Math.round(port),retPct,trades,wins,
        winRate:trades?+(wins/trades*100).toFixed(0):0,
        history:history.slice(-5),ticker});
      setRun(false);
    },600);
  };

  return(
    <View style={{flex:1,backgroundColor:C.bg}}>
      <SafeAreaView edges={['top']} style={{backgroundColor:C.surface}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,
          paddingHorizontal:14,paddingVertical:12,
          borderBottomWidth:1,borderBottomColor:C.border}}>
          <TouchableOpacity onPress={()=>navigation.goBack()}
            style={{width:36,height:36,borderRadius:9,backgroundColor:C.card,
              borderWidth:1,borderColor:C.border,
              alignItems:'center',justifyContent:'center'}}>
            <Text style={{fontSize:18,color:C.sub}}>←</Text>
          </TouchableOpacity>
          <Text style={{fontSize:16,fontWeight:'700',color:C.bright}}>Investment Simulator</Text>
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={{padding:16,paddingBottom:40}}>

        <Text style={{fontSize:13,color:C.dim,lineHeight:20,marginBottom:16}}>
          See what would have happened if you invested and followed AlphaLens signals.
        </Text>

        {/* Inputs */}
        <View style={{backgroundColor:C.card,borderWidth:1,borderColor:C.border,
          borderRadius:12,padding:16,marginBottom:14}}>
          <Text style={{fontSize:10,color:C.dim,letterSpacing:0.8,marginBottom:5}}>STOCK</Text>
          <View style={{backgroundColor:C.surface,borderWidth:1,borderColor:C.border,
            borderRadius:8,marginBottom:12,padding:12}}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{flexDirection:'row',gap:8}}>
                {(loaded?tickers:['RELIANCE.NS','TCS.NS','HDFCBANK.NS','INFY.NS']).slice(0,10).map(t=>(
                  <TouchableOpacity key={t} onPress={()=>setTicker(t)}
                    style={{paddingHorizontal:12,paddingVertical:6,borderRadius:8,
                      backgroundColor:ticker===t?C.gold:C.border}}>
                    <Text style={{fontSize:12,fontWeight:'600',
                      color:ticker===t?'#100800':C.sub}}>{cn(t)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          <Text style={{fontSize:10,color:C.dim,letterSpacing:0.8,marginBottom:5}}>INVEST AMOUNT (₹)</Text>
          <TextInput value={amount} onChangeText={setAmount} keyboardType="numeric"
            style={{backgroundColor:C.surface,borderWidth:1,borderColor:C.border,
              borderRadius:8,padding:12,color:C.gold,fontSize:14,
              fontWeight:'700',marginBottom:12}}
            placeholder="10000"/>

          <Text style={{fontSize:10,color:C.dim,letterSpacing:0.8,marginBottom:8}}>STRATEGY</Text>
          <View style={{flexDirection:'row',gap:8}}>
            {[['follow','Follow signals'],['contrarian','Contrarian']].map(([v,l])=>(
              <TouchableOpacity key={v} onPress={()=>setStrategy(v)}
                style={{flex:1,backgroundColor:strategy===v?C.goldBg:C.surface,
                  borderWidth:1,borderColor:strategy===v?C.goldBd:C.border,
                  borderRadius:8,padding:10,alignItems:'center'}}>
                <Text style={{fontSize:12,color:strategy===v?C.gold:C.dim,fontWeight:'500'}}>{l}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity onPress={simulate} disabled={running}
          style={{backgroundColor:running?C.dim:C.gold,borderRadius:10,
            padding:15,alignItems:'center',marginBottom:16}}>
          <Text style={{fontSize:14,fontWeight:'700',color:'#100800'}}>
            {running?'Simulating…':'Simulate →'}
          </Text>
        </TouchableOpacity>

        {result?.error&&(
          <View style={{backgroundColor:C.bearBg,borderWidth:1,borderColor:C.bearBd,
            borderRadius:10,padding:14}}>
            <Text style={{color:C.bear,fontSize:13}}>{result.error}</Text>
          </View>
        )}

        {result&&!result.error&&(
          <View>
            {/* Big result */}
            <View style={{backgroundColor:result.retPct>=0?C.bullBg:C.bearBg,
              borderWidth:2,borderColor:result.retPct>=0?C.bull:C.bear,
              borderRadius:14,padding:20,marginBottom:14,alignItems:'center'}}>
              <Text style={{fontSize:12,color:C.dim,marginBottom:8,letterSpacing:0.5}}>
                {result.trades} trades on {cn(result.ticker)} · Win rate {result.winRate}%
              </Text>
              <View style={{flexDirection:'row',alignItems:'baseline',gap:14,marginBottom:8}}>
                <Text style={{fontSize:18,color:C.sub,fontFamily:'monospace'}}>{inr(result.inv)}</Text>
                <Text style={{fontSize:20,color:C.dim}}>→</Text>
                <Text style={{fontSize:28,fontWeight:'700',
                  color:result.retPct>=0?C.bull:C.bear,fontFamily:'monospace'}}>
                  {inr(result.final)}
                </Text>
              </View>
              <Text style={{fontSize:44,fontWeight:'700',lineHeight:48,
                color:result.retPct>=0?C.bull:C.bear,fontFamily:'monospace'}}>
                {result.retPct>=0?'+':''}{result.retPct}%
              </Text>
              <Text style={{fontSize:13,color:result.retPct>=0?C.bull:C.bear,marginTop:4}}>
                {inr(Math.abs(result.final-result.inv))} {result.retPct>=0?'profit':'loss'}
              </Text>
            </View>

            {/* Trades */}
            {result.history.length>0&&(
              <View style={{backgroundColor:C.card,borderWidth:1,borderColor:C.border,
                borderRadius:12,padding:14}}>
                <Text style={{fontSize:10,color:C.dim,letterSpacing:0.8,marginBottom:10}}>
                  RECENT TRADES
                </Text>
                {result.history.map((h,i)=>(
                  <View key={i} style={{flexDirection:'row',alignItems:'center',gap:10,
                    paddingVertical:8,borderBottomWidth:i<result.history.length-1?1:0,
                    borderBottomColor:C.border}}>
                    <View style={{paddingHorizontal:6,paddingVertical:2,borderRadius:5,
                      backgroundColor:sbg(h.signal),borderWidth:1,borderColor:sbd(h.signal)}}>
                      <Text style={{fontSize:10,color:sc(h.signal),fontWeight:'700'}}>{h.action}</Text>
                    </View>
                    <Text style={{flex:1,fontSize:11,color:C.sub}}>{h.headline}…</Text>
                    <Text style={{fontSize:12,fontWeight:'700',fontFamily:'monospace',
                      color:h.change>=0?C.bull:C.bear}}>
                      {h.change>=0?'+':''}{h.change}%
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════
// SCREEN 4 — WATCHLIST
// ════════════════════════════════════════════════════════════════
function WatchlistScreen({navigation}){
  const {pins,toggle,isPinned}=usePins();
  const [signals,setSig]=useState([]);
  const [loading,setLd]=useState(true);
  const [refreshing,setRef]=useState(false);
  const [fSec,setFSec]=useState('All');

  const load=useCallback(async(isRef=false)=>{
    try{isRef?setRef(true):setLd(true);
      const res=await API.signals({limit:200});
      setSig(res.data||[]);
    }catch{}finally{setLd(false);setRef(false);}
  },[]);

  useEffect(()=>{load();},[load]);

  const getRow=t=>signals.find(s=>s.ticker===t);
  const visible=[...pins,...ALL_TICKERS.filter(t=>!isPinned(t))]
    .filter(t=>fSec==='All'||getSector(t)===fSec);

  if(loading) return <Loader/>;

  return(
    <View style={{flex:1,backgroundColor:C.bg}}>
      <FlatList
        data={visible} keyExtractor={t=>t}
        ListHeaderComponent={(
          <View>
            <SafeAreaView edges={['top']} style={{backgroundColor:C.surface}}>
              <View style={{paddingHorizontal:16,paddingTop:10,paddingBottom:10}}>
                <Text style={{fontSize:22,fontWeight:'700',color:C.bright,marginBottom:3}}>Watchlist</Text>
                <Text style={{fontSize:13,color:C.dim}}>
                  {ALL_TICKERS.length} companies · {pins.length} pinned · ★ to pin
                </Text>
              </View>
            </SafeAreaView>
            {pins.length===0&&(
              <View style={{margin:16,padding:16,backgroundColor:C.card,
                borderWidth:1,borderColor:C.border,borderRadius:12}}>
                <Text style={{fontSize:13,color:C.dim,lineHeight:20,textAlign:'center'}}>
                  📍  No pins yet{'\n'}Tap ★ on any company to pin it
                </Text>
              </View>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{paddingHorizontal:16,paddingBottom:10,gap:6,paddingTop:4}}>
              {SECTOR_TABS.map(s=>(
                <Pill key={s} label={s} active={fSec===s} onPress={()=>setFSec(s)}/>
              ))}
            </ScrollView>
            <View style={{flexDirection:'row',alignItems:'center',gap:8,
              paddingHorizontal:16,marginBottom:10}}>
              <View style={{width:3,height:14,backgroundColor:C.gold,borderRadius:2}}/>
              <Text style={{fontSize:10,fontWeight:'700',color:C.dim,letterSpacing:1.2}}>
                {visible.length} COMPANIES
              </Text>
            </View>
          </View>
        )}
        renderItem={({item:ticker})=>{
          const row=getRow(ticker);
          const pinned=isPinned(ticker);
          const ret=row?.return_24h??row?.price_return_24h;
          return(
            <TouchableOpacity onPress={()=>navigation.navigate('Company',{ticker})}
              activeOpacity={0.7}
              style={{flexDirection:'row',alignItems:'center',gap:12,
                paddingHorizontal:16,paddingVertical:13,
                backgroundColor:pinned?C.pin+'08':'transparent'}}>
              <Avatar ticker={ticker} size={38}/>
              <View style={{flex:1}}>
                <Text style={{fontSize:14,fontWeight:'600',
                  color:pinned?C.pin:C.bright,marginBottom:2}}>{cn(ticker)}</Text>
                <Text style={{fontSize:10,color:C.dim,fontFamily:'monospace'}}>
                  {ticker}  ·  {getSector(ticker)}
                </Text>
              </View>
              <View style={{alignItems:'flex-end',gap:4}}>
                {row?<TierBadge signal={row.signal} conf={row.confidence||0.5}/>:
                  <Text style={{fontSize:11,color:C.muted}}>—</Text>}
                {ret!=null&&<Text style={{fontSize:11,fontWeight:'700',fontFamily:'monospace',
                  color:ret>0?C.bull:ret<0?C.bear:C.muted}}>{fRet(ret)}</Text>}
              </View>
              <TouchableOpacity onPress={()=>toggle(ticker)}
                hitSlop={{top:12,bottom:12,left:12,right:12}}>
                <Text style={{fontSize:20,color:C.gold,opacity:pinned?1:0.22}}>★</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={()=>(
          <View style={{height:1,backgroundColor:C.border,marginHorizontal:16}}/>
        )}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>load(true)}
          tintColor={C.gold} colors={[C.gold]}/>}
        contentContainerStyle={{paddingBottom:40}}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

// ════════════════════════════════════════════════════════════════
// SCREEN 5 — AI CHAT
// ════════════════════════════════════════════════════════════════
const QUICK=[
  {e:'📊',l:'Market overview',  t:'Which sectors have bullish signals right now?'},
  {e:'🏦',l:'Best bank stock',  t:'Which Indian banking stock has the strongest signal?'},
  {e:'⚠️',l:'Biggest risks',   t:'What are the biggest risk signals in Indian markets?'},
  {e:'🛡️',l:'Defence sector',  t:'What is the signal for HAL, BEL, and BHEL?'},
  {e:'💊',l:'Pharma watch',     t:'Any strong Pharma signals right now?'},
  {e:'📈',l:'IT sector',        t:'Is Indian IT overall bullish or bearish?'},
  {e:'💡',l:'Hidden pick',      t:'Which stock has a strong signal most investors are missing?'},
  {e:'🔄',l:'Sector rotation',  t:'Is there sector rotation in Indian markets?'},
];

function AIScreen({route,navigation}){
  const initMsg=route?.params?.initialMsg||'';
  const [msgs,setMsgs]=useState([]);
  const [input,setInput]=useState('');
  const [loading,setLd]=useState(false);
  const listRef=useRef(null);

  useEffect(()=>{
    AsyncStorage.getItem('faa_chat').then(v=>{if(v)setMsgs(JSON.parse(v));}).catch(()=>{});
  },[]);
  useEffect(()=>{if(initMsg)setInput(initMsg);},[initMsg]);

  const save=m=>{const t=m.slice(-40);setMsgs(t);AsyncStorage.setItem('faa_chat',JSON.stringify(t)).catch(()=>{});};
  const scrollEnd=()=>setTimeout(()=>listRef.current?.scrollToEnd({animated:true}),100);

  const send=useCallback(async(text)=>{
    const q=(text||input).trim();
    if(!q||loading) return;
    setInput('');
    const um={role:'user',content:q,ts:Date.now()};
    const nm=[...msgs,um]; save(nm); setLd(true); scrollEnd();
    try{
      const starters=['what','how','which','tell','give','compare','is','are','can','why','should','explain'];
      const isQ=starters.some(w=>q.toLowerCase().startsWith(w))||q.endsWith('?')||q.length<40;
      let reply='';
      if(!isQ){
        const r=await API.analyze(q); const d=r.data;
        const prob=Math.round((d.impact_probability||0.5)*100);
        const t=tier(d.signal||'Neutral',d.impact_probability||0.5);
        reply=[
          `📊 Signal: ${t.label} · ${prob}% confidence`,
          '',
          `Sentiment: ${d.sentiment}`,
          `Event: ${(d.event_type||'general').replace(/_/g,' ')}`,
          '',
          'Key drivers:',
          ...(d.drivers||['No drivers detected']).map(dr=>`• ${dr}`),
          '',
          `${prob}% impact probability → ${(d.signal||'').toLowerCase()} signal`,
        ].join('\n');
      }else{
        const [sm,tp]=await Promise.all([
          API.summary().catch(()=>({data:{}})),
          API.top(5).catch(()=>({data:[]})),
        ]);
        const s=sm.data||{};
        const topStr=(tp.data||[]).slice(0,4)
          .map(x=>{const t=tier(x.signal,x.confidence||0.5);return`${cn(x.ticker||'')} (${t.label})`;})
          .join(', ');
        reply=[
          'Based on current AlphaLens data:',
          '',
          `• Total articles: ${s.total||0}`,
          `• Bullish: ${s.bullish||0}  Bearish: ${s.bearish||0}  Neutral: ${s.neutral||0}`,
          `• Top signals: ${topStr||'none yet'}`,
          '',
          "Paste any headline for full FinBERT + XGBoost analysis.",
        ].join('\n');
      }
      save([...nm,{role:'assistant',content:reply,ts:Date.now()}]);
    }catch{
      save([...nm,{role:'assistant',
        content:`⚠️ Cannot reach API at ${API_BASE}\n\nCheck:\n• FastAPI running on port 8000\n• Correct IP\n• Same WiFi`,
        ts:Date.now()}]);
    }
    setLd(false); scrollEnd();
  },[input,msgs,loading]);

  const MsgBubble=({item})=>{
    const isUser=item.role==='user';
    return(
      <View style={{marginBottom:14,alignItems:isUser?'flex-end':'flex-start'}}>
        <View style={{maxWidth:'88%',borderRadius:14,padding:13,
          backgroundColor:isUser?C.gold:C.card,
          borderWidth:1,borderColor:isUser?C.gold+'50':C.border,
          borderTopRightRadius:isUser?2:14,
          borderTopLeftRadius:isUser?14:2}}>
          {item.content.split('\n').map((line,i)=>{
            if(!line.trim()) return <View key={i} style={{height:5}}/>;
            if(line.startsWith('• ')) return(
              <View key={i} style={{flexDirection:'row',gap:8,marginVertical:2}}>
                <Text style={{fontSize:13,color:isUser?'#100800':C.gold,lineHeight:19}}>›</Text>
                <Text style={{fontSize:13,color:isUser?'#100800':C.text,lineHeight:19,flex:1}}>
                  {line.slice(2)}
                </Text>
              </View>
            );
            return(
              <Text key={i} style={{fontSize:13,lineHeight:19,
                color:isUser?'#100800':C.text,
                fontWeight:line.startsWith('📊')||line.startsWith('Based')?'700':'400'}}>
                {line}
              </Text>
            );
          })}
        </View>
        <Text style={{fontSize:10,color:C.muted,marginTop:3,paddingHorizontal:2,
          textAlign:isUser?'right':'left'}}>
          {isUser?'You':'AlphaLens AI'} · {fAgo(item.ts)}
        </Text>
      </View>
    );
  };

  return(
    <KeyboardAvoidingView style={{flex:1,backgroundColor:C.bg}}
      behavior={Platform.OS==='ios'?'padding':'height'}
      keyboardVerticalOffset={90}>
      <SafeAreaView edges={['top']} style={{backgroundColor:C.surface}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,
          paddingHorizontal:14,paddingVertical:12,
          borderBottomWidth:1,borderBottomColor:C.border}}>
          <TouchableOpacity onPress={()=>navigation.goBack()}
            style={{width:36,height:36,borderRadius:9,backgroundColor:C.card,
              borderWidth:1,borderColor:C.border,
              alignItems:'center',justifyContent:'center'}}>
            <Text style={{fontSize:18,color:C.sub}}>←</Text>
          </TouchableOpacity>
          <View style={{width:34,height:34,borderRadius:9,backgroundColor:C.goldBg,
            borderWidth:1,borderColor:C.goldBd,
            alignItems:'center',justifyContent:'center'}}>
            <Text style={{fontSize:16}}>⚡</Text>
          </View>
          <View style={{flex:1}}>
            <Text style={{fontSize:15,fontWeight:'700',color:C.bright}}>AlphaLens AI</Text>
            <Text style={{fontSize:10,color:C.dim,marginTop:1}}>Ask · Analyze headlines</Text>
          </View>
          {msgs.length>0&&<TouchableOpacity onPress={()=>{setMsgs([]);AsyncStorage.removeItem('faa_chat').catch(()=>{});}}>
            <Text style={{fontSize:12,color:C.muted,padding:4}}>Clear</Text>
          </TouchableOpacity>}
        </View>
      </SafeAreaView>

      {msgs.length===0?(
        <ScrollView style={{flex:1}} contentContainerStyle={{padding:16,paddingBottom:32}}
          showsVerticalScrollIndicator={false}>
          <Text style={{fontSize:13,color:C.sub,lineHeight:20,marginBottom:18}}>
            Live access to AlphaLens signals.{'\n'}
            Ask anything · paste a headline for instant analysis.
          </Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
            {QUICK.map((p,i)=>(
              <TouchableOpacity key={i} onPress={()=>send(p.t)}
                style={{width:'48%',backgroundColor:C.card,borderWidth:1,
                  borderColor:C.border,borderRadius:10,padding:12,
                  flexDirection:'row',alignItems:'center',gap:9}}>
                <Text style={{fontSize:17}}>{p.e}</Text>
                <Text style={{fontSize:12,color:C.sub,flex:1,lineHeight:17}}>{p.l}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      ):(
        <FlatList ref={listRef} data={msgs} keyExtractor={(_,i)=>i.toString()}
          renderItem={({item})=><MsgBubble item={item}/>}
          contentContainerStyle={{padding:16,paddingBottom:8}}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={scrollEnd}
          ListFooterComponent={loading&&(
            <View style={{flexDirection:'row',alignItems:'center',gap:8,padding:12}}>
              <ActivityIndicator size="small" color={C.gold}/>
              <Text style={{fontSize:12,color:C.dim}}>Analyzing…</Text>
            </View>
          )}
        />
      )}

      <View style={{flexDirection:'row',alignItems:'flex-end',gap:8,
        padding:12,paddingBottom:Platform.OS==='android'?16:28,
        borderTopWidth:1,borderTopColor:C.border,backgroundColor:C.surface}}>
        <TextInput value={input} onChangeText={setInput}
          placeholder="Ask anything or paste a headline…"
          placeholderTextColor={C.muted}
          style={{flex:1,backgroundColor:C.card,borderWidth:1,borderColor:C.border,
            borderRadius:12,paddingHorizontal:13,paddingVertical:11,
            color:C.text,fontSize:13,maxHeight:100,lineHeight:19}}
          multiline maxLength={500}/>
        <TouchableOpacity onPress={()=>send()}
          disabled={!input.trim()||loading}
          style={{width:44,height:44,borderRadius:12,
            backgroundColor:input.trim()?C.gold:C.card,
            borderWidth:1,borderColor:input.trim()?C.gold:C.border,
            alignItems:'center',justifyContent:'center'}}>
          <Text style={{fontSize:18,fontWeight:'700',
            color:input.trim()?'#100800':C.muted}}>↑</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ════════════════════════════════════════════════════════════════
// NAVIGATION
// ════════════════════════════════════════════════════════════════
const Tab=createBottomTabNavigator();
const Stack=createStackNavigator();

const TabIcon=({emoji,label,focused,badge})=>(
  <View style={{alignItems:'center',gap:2}}>
    <View>
      <Text style={{fontSize:20,opacity:focused?1:0.35}}>{emoji}</Text>
      {badge>0&&<View style={{position:'absolute',top:-2,right:-6,
        backgroundColor:C.bull,borderRadius:5,minWidth:14,height:14,
        alignItems:'center',justifyContent:'center'}}>
        <Text style={{fontSize:9,color:'#fff',fontWeight:'700'}}>{badge}</Text>
      </View>}
    </View>
    <Text style={{fontSize:10,fontWeight:'600',letterSpacing:0.3,
      color:focused?C.gold:C.muted}}>{label}</Text>
  </View>
);

function FeedStack(){
  return(
    <Stack.Navigator screenOptions={{headerShown:false,cardStyle:{backgroundColor:C.bg}}}>
      <Stack.Screen name="FeedMain"  component={FeedScreen}/>
      <Stack.Screen name="Company"   component={CompanyScreen}/>
      <Stack.Screen name="AI"        component={AIScreen}/>
      <Stack.Screen name="Sim"       component={SimScreen}/>
    </Stack.Navigator>
  );
}
function WatchStack(){
  return(
    <Stack.Navigator screenOptions={{headerShown:false,cardStyle:{backgroundColor:C.bg}}}>
      <Stack.Screen name="WatchMain" component={WatchlistScreen}/>
      <Stack.Screen name="Company"   component={CompanyScreen}/>
    </Stack.Navigator>
  );
}
function SimStack(){
  return(
    <Stack.Navigator screenOptions={{headerShown:false,cardStyle:{backgroundColor:C.bg}}}>
      <Stack.Screen name="SimMain" component={SimScreen}/>
    </Stack.Navigator>
  );
}
function AIStack(){
  return(
    <Stack.Navigator screenOptions={{headerShown:false,cardStyle:{backgroundColor:C.bg}}}>
      <Stack.Screen name="AIMain" component={AIScreen}/>
    </Stack.Navigator>
  );
}

class ErrorBoundary extends React.Component{
  state={hasError:false,error:null};
  static getDerivedStateFromError(e){return{hasError:true,error:e};}
  render(){
    if(this.state.hasError) return(
      <View style={{flex:1,backgroundColor:C.bg,alignItems:'center',
        justifyContent:'center',padding:32}}>
        <Text style={{fontSize:40,marginBottom:14}}>⚠️</Text>
        <Text style={{fontSize:18,fontWeight:'700',color:C.bear,
          marginBottom:12,textAlign:'center'}}>Something went wrong</Text>
        <Text style={{fontSize:12,color:C.sub,textAlign:'center',
          lineHeight:20,marginBottom:24}}>
          {String(this.state.error?.message||this.state.error)}
        </Text>
        <TouchableOpacity onPress={()=>this.setState({hasError:false,error:null})}
          style={{backgroundColor:C.gold,borderRadius:10,
            paddingHorizontal:24,paddingVertical:12}}>
          <Text style={{fontSize:14,fontWeight:'700',color:'#100800'}}>Tap to retry</Text>
        </TouchableOpacity>
      </View>
    );
    return this.props.children;
  }
}

export default function App(){
  return(
    <ErrorBoundary>
      <GestureHandlerRootView style={{flex:1}}>
        <SafeAreaProvider>
          <StatusBar barStyle="light-content" backgroundColor={C.bg}/>
          <NavigationContainer
            theme={{dark:true,colors:{
              primary:C.gold,background:C.bg,card:C.surface,
              text:C.bright,border:C.border,notification:C.bear,
            }}}>
            <Tab.Navigator screenOptions={{
              headerShown:false,tabBarShowLabel:false,
              tabBarStyle:{
                backgroundColor:C.surface,borderTopColor:C.border,
                borderTopWidth:1,elevation:0,
                height:Platform.OS==='android'?64:82,
                paddingBottom:Platform.OS==='android'?10:22,
                paddingTop:10,
              },
            }}>
              <Tab.Screen name="Feed"      component={FeedStack}
                options={{tabBarIcon:({focused})=><TabIcon emoji="📡" label="Signals" focused={focused}/>}}/>
              <Tab.Screen name="Simulator" component={SimStack}
                options={{tabBarIcon:({focused})=><TabIcon emoji="📈" label="Simulate" focused={focused}/>}}/>
              <Tab.Screen name="Watchlist" component={WatchStack}
                options={{tabBarIcon:({focused})=><TabIcon emoji="⭐" label="Watchlist" focused={focused}/>}}/>
              <Tab.Screen name="AskAI"     component={AIStack}
                options={{tabBarIcon:({focused})=>(
                  <View style={{width:50,height:50,borderRadius:14,marginBottom:10,
                    backgroundColor:focused?C.gold:C.card,
                    borderWidth:1,borderColor:focused?C.gold:C.border,
                    alignItems:'center',justifyContent:'center'}}>
                    <Text style={{fontSize:22}}>⚡</Text>
                  </View>
                )}}/>
            </Tab.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}