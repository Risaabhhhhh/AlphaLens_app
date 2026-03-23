/**
 * ╔══════════════════════════════════════════════════════╗
 * ║           AlphaLens — NSE/BSE Intelligence           ║
 * ║                  finalalphaapp                       ║
 * ╚══════════════════════════════════════════════════════╝
 *
 * SETUP (do this before running):
 *
 * 1. Open PowerShell and run:
 *      ipconfig
 *    Find "IPv4 Address" under "Wireless LAN adapter Wi-Fi"
 *    Example: 192.168.1.42
 *
 * 2. Update the API_BASE line below with YOUR IP:
 *      const API_BASE = 'http://YOUR_IP:8000';
 *
 * 3. Start FastAPI on your PC:
 *      cd financial-news-alpha-detector
 *      venv\Scripts\activate
 *      uvicorn src.api.main:app --host 0.0.0.0 --port 8000
 *
 * 4. Connect your phone to the SAME WiFi as your PC
 *
 * 5. Run: npx expo start -c
 *    Scan QR code with Expo Go
 */

import React, {
  useState, useEffect, useCallback, useRef, useMemo
} from 'react';
import {
  View, Text, TouchableOpacity, FlatList, ScrollView,
  TextInput, StyleSheet, Platform, RefreshControl,
  ActivityIndicator, KeyboardAvoidingView, StatusBar,
  Dimensions, Animated,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

// ┌─────────────────────────────────────────────────────────┐
// │  ⚙️  CONFIG — UPDATE YOUR IP HERE                       │
// └─────────────────────────────────────────────────────────┘
const API_BASE = 'http://YOUR_LOCAL_IP:8000';
// Change to your PC IP from ipconfig ↑

const { width: SCREEN_W } = Dimensions.get('window');

// ┌─────────────────────────────────────────────────────────┐
// │  🎨  DESIGN TOKENS                                       │
// └─────────────────────────────────────────────────────────┘
const T = {
  // Backgrounds
  bg:       '#0B0D14',
  surface:  '#11131C',
  card:     '#161923',
  cardHi:   '#1C2030',

  // Borders
  border:   '#1E2236',
  borderHi: '#2E3452',

  // Text
  bright:   '#E8EBF8',
  text:     '#C2C8E8',
  sub:      '#8890B8',
  dim:      '#5C6488',
  muted:    '#343852',

  // Brand gold
  gold:     '#C9A84C',
  goldBg:   '#C9A84C18',
  goldBd:   '#C9A84C50',

  // Signal — Bullish
  bull:     '#2EBD7A',
  bullBg:   '#2EBD7A15',
  bullBd:   '#2EBD7A50',

  // Signal — Bearish
  bear:     '#E05252',
  bearBg:   '#E0525215',
  bearBd:   '#E0525250',

  // Signal — Neutral (same as gold)
  neut:     '#C9A84C',
  neutBg:   '#C9A84C15',
  neutBd:   '#C9A84C50',

  // Pin
  pin:      '#F08040',
  pinBg:    '#F0804015',
  pinBd:    '#F0804050',
};

// ┌─────────────────────────────────────────────────────────┐
// │  🛠️  HELPERS                                             │
// └─────────────────────────────────────────────────────────┘
const sigColor  = s => s === 'Bullish' ? T.bull  : s === 'Bearish' ? T.bear  : T.neut;
const sigBg     = s => s === 'Bullish' ? T.bullBg: s === 'Bearish' ? T.bearBg: T.neutBg;
const sigBd     = s => s === 'Bullish' ? T.bullBd: s === 'Bearish' ? T.bearBd: T.neutBd;
const sigArrow  = s => s === 'Bullish' ? '↑'     : s === 'Bearish' ? '↓'     : '→';
const fRet      = n => n != null ? `${n > 0 ? '+' : ''}${(n * 100).toFixed(2)}%` : '—';
const fPct      = n => `${Math.round((n || 0.5) * 100)}%`;
const fAgo      = ts => {
  if (!ts) return '';
  const s = (Date.now() - new Date(ts * 1000 || ts)) / 1000;
  if (s < 60)    return 'just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

// ┌─────────────────────────────────────────────────────────┐
// │  🏢  COMPANY MASTER DATA                                 │
// └─────────────────────────────────────────────────────────┘
const COMPANY = {
  'RELIANCE.NS': { name: 'Reliance Industries', sector: 'Energy'   },
  'TCS.NS':      { name: 'TCS',                  sector: 'IT'       },
  'HDFCBANK.NS': { name: 'HDFC Bank',            sector: 'Banking'  },
  'INFY.NS':     { name: 'Infosys',              sector: 'IT'       },
  'ICICIBANK.NS':{ name: 'ICICI Bank',           sector: 'Banking'  },
  'HINDUNILVR.NS':{ name: 'HUL',                 sector: 'FMCG'    },
  'ITC.NS':      { name: 'ITC',                  sector: 'FMCG'    },
  'SBIN.NS':     { name: 'SBI',                  sector: 'Banking'  },
  'KOTAKBANK.NS':{ name: 'Kotak Bank',           sector: 'Banking'  },
  'AXISBANK.NS': { name: 'Axis Bank',            sector: 'Banking'  },
  'LT.NS':       { name: 'L&T',                  sector: 'Infra'    },
  'MARUTI.NS':   { name: 'Maruti Suzuki',        sector: 'Auto'     },
  'SUNPHARMA.NS':{ name: 'Sun Pharma',           sector: 'Pharma'   },
  'WIPRO.NS':    { name: 'Wipro',                sector: 'IT'       },
  'BAJFINANCE.NS':{ name: 'Bajaj Finance',       sector: 'Finance'  },
  'NESTLEIND.NS':{ name: 'Nestlé India',         sector: 'FMCG'    },
  'TITAN.NS':    { name: 'Titan',                sector: 'Consumer' },
  'ADANIENT.NS': { name: 'Adani Enterprises',    sector: 'Conglom'  },
  'TATAMOTORS.NS':{ name: 'Tata Motors',         sector: 'Auto'     },
  'TATASTEEL.NS':{ name: 'Tata Steel',           sector: 'Metals'   },
  'JSWSTEEL.NS': { name: 'JSW Steel',            sector: 'Metals'   },
  'ONGC.NS':     { name: 'ONGC',                 sector: 'Energy'   },
  'NTPC.NS':     { name: 'NTPC',                 sector: 'Energy'   },
  'POWERGRID.NS':{ name: 'Power Grid',           sector: 'Energy'   },
  'COALINDIA.NS':{ name: 'Coal India',           sector: 'Energy'   },
  'HINDALCO.NS': { name: 'Hindalco',             sector: 'Metals'   },
  'INDUSINDBK.NS':{ name: 'IndusInd Bank',       sector: 'Banking'  },
  'BRITANNIA.NS':{ name: 'Britannia',            sector: 'FMCG'    },
  'BAJAJFINSV.NS':{ name: 'Bajaj Finserv',       sector: 'Finance'  },
  'BPCL.NS':     { name: 'BPCL',                 sector: 'Energy'   },
  'HEROMOTOCO.NS':{ name: 'Hero MotoCorp',       sector: 'Auto'     },
  'HDFCLIFE.NS': { name: 'HDFC Life',            sector: 'Finance'  },
  'SBILIFE.NS':  { name: 'SBI Life',             sector: 'Finance'  },
  'APOLLOHOSP.NS':{ name: 'Apollo Hospitals',    sector: 'Health'   },
  'DIVISLAB.NS': { name: "Divi's Lab",            sector: 'Pharma'   },
  'EICHERMOT.NS':{ name: 'Eicher Motors',        sector: 'Auto'     },
  'ZOMATO.NS':   { name: 'Zomato',               sector: 'Digital'  },
  'PAYTM.NS':    { name: 'Paytm',                sector: 'Digital'  },
  'INDIGO.NS':   { name: 'IndiGo',               sector: 'Digital'  },
  'IRCTC.NS':    { name: 'IRCTC',                sector: 'Digital'  },
  'HAL.NS':      { name: 'HAL',                  sector: 'Defence'  },
  'BEL.NS':      { name: 'BEL',                  sector: 'Defence'  },
  'BHEL.NS':     { name: 'BHEL',                 sector: 'Defence'  },
  'DRREDDY.NS':  { name: "Dr Reddy's",           sector: 'Pharma'   },
  'CIPLA.NS':    { name: 'Cipla',                sector: 'Pharma'   },
  'LUPIN.NS':    { name: 'Lupin',                sector: 'Pharma'   },
  'BIOCON.NS':   { name: 'Biocon',               sector: 'Pharma'   },
  'HCLTECH.NS':  { name: 'HCL Tech',             sector: 'IT'       },
  'TECHM.NS':    { name: 'Tech Mahindra',        sector: 'IT'       },
  'PERSISTENT.NS':{ name: 'Persistent',          sector: 'IT'       },
  'LTIM.NS':     { name: 'LTIMindtree',          sector: 'IT'       },
  'MPHASIS.NS':  { name: 'Mphasis',              sector: 'IT'       },
  'M&M.NS':      { name: 'M&M',                  sector: 'Auto'     },
  'BAJAJ-AUTO.NS':{ name: 'Bajaj Auto',          sector: 'Auto'     },
  'TVSMOTOR.NS': { name: 'TVS Motor',            sector: 'Auto'     },
  'MUTHOOTFIN.NS':{ name: 'Muthoot Finance',     sector: 'Finance'  },
  'CHOLAFIN.NS': { name: 'Chola Finance',        sector: 'Finance'  },
  'SHRIRAMFIN.NS':{ name: 'Shriram Finance',     sector: 'Finance'  },
  'VEDL.NS':     { name: 'Vedanta',              sector: 'Metals'   },
  'SAIL.NS':     { name: 'SAIL',                 sector: 'Metals'   },
  'POLICYBZR.NS':{ name: 'PolicyBazaar',         sector: 'Digital'  },
  'DELHIVERY.NS':{ name: 'Delhivery',            sector: 'Digital'  },
};

const ALL_TICKERS = Object.keys(COMPANY);
const cn     = t => COMPANY[t]?.name || t.replace('.NS', '');
const sector = t => COMPANY[t]?.sector || '';
const cinit  = t => cn(t).split(/[\s&]+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const SECTORS = [
  'All', 'Banking', 'IT', 'FMCG', 'Pharma', 'Auto',
  'Finance', 'Energy', 'Metals', 'Defence', 'Digital',
];

const AVATAR_COLORS = [
  '#4A8FD4', '#2EBD7A', '#C9A84C', '#F08040',
  '#9B6FD4', '#E05252', '#4AC9BD', '#D46FA0',
];
const aColor = t => AVATAR_COLORS[t.charCodeAt(0) % AVATAR_COLORS.length];

// ┌─────────────────────────────────────────────────────────┐
// │  🌐  API CLIENT                                          │
// └─────────────────────────────────────────────────────────┘
const http = axios.create({ baseURL: API_BASE, timeout: 12000 });

const API = {
  signals:  (params = {}) => http.get('/signals',   { params: { limit: 200, ...params } }),
  top:      (limit = 10)  => http.get('/top',        { params: { limit } }),
  summary:  ()            => http.get('/summary'),
  model:    ()            => http.get('/model/info'),
  analyze:  (headline)    => http.post('/analyze',   { headline }),
};

// ┌─────────────────────────────────────────────────────────┐
// │  📌  PINS HOOK — persisted to device                     │
// └─────────────────────────────────────────────────────────┘
const PINS_KEY = 'faa_pins_v1';

function usePins() {
  const [pins, setPins] = useState([]);

  useEffect(() => {
    AsyncStorage.getItem(PINS_KEY)
      .then(v => { if (v) setPins(JSON.parse(v)); })
      .catch(() => {});
  }, []);

  const toggle = useCallback(ticker => {
    setPins(prev => {
      const next = prev.includes(ticker)
        ? prev.filter(t => t !== ticker)
        : [...prev, ticker];
      AsyncStorage.setItem(PINS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const isPinned = useCallback(t => pins.includes(t), [pins]);
  return { pins, toggle, isPinned };
}

// ┌─────────────────────────────────────────────────────────┐
// │  🧩  SHARED COMPONENTS                                   │
// └─────────────────────────────────────────────────────────┘

/** Signal badge — Bullish / Bearish / Neutral */
const Badge = ({ signal, size = 'md' }) => {
  const sig = signal || 'Neutral';
  const fontSize = size === 'lg' ? 14 : size === 'sm' ? 10 : 12;
  const px = size === 'lg' ? 13 : size === 'sm' ? 6 : 9;
  const py = size === 'lg' ? 5  : size === 'sm' ? 2 : 3;
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center',
      borderWidth: 1, borderRadius: 6,
      paddingHorizontal: px, paddingVertical: py,
      backgroundColor: sigBg(sig), borderColor: sigBd(sig),
    }}>
      <Text style={{ fontFamily: 'monospace', fontSize, fontWeight: '600', color: sigColor(sig) }}>
        {sigArrow(sig)}  {sig}
      </Text>
    </View>
  );
};

/** Circular company avatar with initials */
const Avatar = ({ ticker, size = 38 }) => {
  const c = aColor(ticker);
  return (
    <View style={{
      width: size, height: size, borderRadius: size * 0.25,
      backgroundColor: c + '22', borderWidth: 1, borderColor: c + '50',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ color: c, fontSize: size * 0.32, fontWeight: '700' }}>
        {cinit(ticker)}
      </Text>
    </View>
  );
};

/** Horizontal filter pill */
const Pill = ({ label, active, color, onPress }) => (
  <TouchableOpacity onPress={onPress} style={{
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1,
    borderColor: active ? (color || T.gold) + '70' : T.border,
    backgroundColor: active ? (color || T.gold) + '18' : 'transparent',
  }}>
    <Text style={{ fontSize: 12, fontWeight: '500', color: active ? (color || T.gold) : T.dim }}>
      {label}
    </Text>
  </TouchableOpacity>
);

/** Section title with gold bar */
const SecTitle = ({ label }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, marginTop: 8, marginBottom: 10 }}>
    <View style={{ width: 3, height: 15, backgroundColor: T.gold, borderRadius: 2 }} />
    <Text style={{ fontSize: 10, fontWeight: '700', color: T.dim, letterSpacing: 1.5 }}>
      {label.toUpperCase()}
    </Text>
  </View>
);

/** Full-screen loading spinner */
const Spinner = ({ text = 'Loading…' }) => (
  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: 14, backgroundColor: T.bg }}>
    <ActivityIndicator size="large" color={T.gold} />
    <Text style={{ fontSize: 13, color: T.dim }}>{text}</Text>
  </View>
);

/** Error card with retry */
const ErrCard = ({ message, onRetry }) => (
  <View style={{ margin: 16, padding: 16, backgroundColor: T.bearBg,
    borderWidth: 1, borderColor: T.bearBd, borderRadius: 12 }}>
    <Text style={{ color: T.bear, fontSize: 13, lineHeight: 20 }}>{message}</Text>
    {onRetry && (
      <TouchableOpacity onPress={onRetry} style={{ marginTop: 10, alignSelf: 'flex-start',
        backgroundColor: T.bear + '30', borderRadius: 7,
        paddingHorizontal: 14, paddingVertical: 7 }}>
        <Text style={{ color: T.bear, fontWeight: '700', fontSize: 13 }}>Retry →</Text>
      </TouchableOpacity>
    )}
  </View>
);

/** Mini stat box */
const StatBox = ({ label, value, color }) => (
  <View style={{ flex: 1, backgroundColor: T.card, borderWidth: 1,
    borderColor: T.border, borderRadius: 10, padding: 13 }}>
    <Text style={{ fontSize: 9, color: T.dim, letterSpacing: 0.8,
      textTransform: 'uppercase', marginBottom: 6 }}>{label}</Text>
    <Text style={{ fontSize: 20, fontWeight: '700', color: color || T.bright,
      fontFamily: 'monospace' }}>{value ?? '—'}</Text>
  </View>
);

/** Confidence bar */
const ConfBar = ({ value, signal, height = 4 }) => (
  <View style={{ flex: 1, height, backgroundColor: T.border,
    borderRadius: height / 2, overflow: 'hidden' }}>
    <View style={{
      width: fPct(value), height: '100%',
      backgroundColor: sigColor(signal || 'Neutral'), borderRadius: height / 2,
    }} />
  </View>
);

// ┌─────────────────────────────────────────────────────────┐
// │  📊  SIGNAL CARD                                         │
// └─────────────────────────────────────────────────────────┘
const SigCard = ({ item, onPress, onPin, pinned }) => {
  const sig = item.signal || 'Neutral';
  const ret = item.return_24h ?? item.price_return_24h;
  const conf = item.confidence || item.importance || 0.5;

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75}
      style={{
        backgroundColor: T.card,
        borderWidth: 1,
        borderColor: pinned ? T.pinBd : T.border,
        borderRadius: 12,
        marginHorizontal: 16,
        marginBottom: 10,
        paddingTop: 13, paddingRight: 14, paddingBottom: 12, paddingLeft: 17,
        overflow: 'hidden',
      }}>
      {/* Left colour bar */}
      <View style={{ position: 'absolute', left: 0, top: 12, bottom: 12,
        width: 3, borderRadius: 2, backgroundColor: sigColor(sig) }} />

      {/* Row 1: Avatar + name + badge */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 9 }}>
        <Avatar ticker={item.ticker || 'XX'} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: T.bright }} numberOfLines={1}>
            {cn(item.ticker || '')}
          </Text>
          <Text style={{ fontSize: 10, color: T.dim, fontFamily: 'monospace', marginTop: 1 }}>
            {item.ticker}  ·  {sector(item.ticker || '')}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 5 }}>
          <Badge signal={sig} size="sm" />
          {ret != null && (
            <Text style={{ fontSize: 11, fontWeight: '700', fontFamily: 'monospace',
              color: ret > 0 ? T.bull : ret < 0 ? T.bear : T.sub }}>
              {fRet(ret)}
            </Text>
          )}
        </View>
      </View>

      {/* Headline */}
      <Text style={{ fontSize: 13, color: T.sub, lineHeight: 19, marginBottom: 10 }}
        numberOfLines={2}>
        {item.headline || '—'}
      </Text>

      {/* Footer: meta + conf bar + pin */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 10, color: T.muted, flex: 1 }} numberOfLines={1}>
          {item.source ? `${item.source} · ` : ''}{fAgo(item.published_at)}
        </Text>
        <ConfBar value={conf} signal={sig} />
        <Text style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: '700',
          color: sigColor(sig), minWidth: 30 }}>
          {fPct(conf)}
        </Text>
        <TouchableOpacity onPress={onPin}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ fontSize: 15, opacity: pinned ? 1 : 0.3 }}>
            {pinned ? '📌' : '📍'}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

// ┌─────────────────────────────────────────────────────────────────┐
// │  📡  SCREEN 1 — SIGNAL FEED                                     │
// └─────────────────────────────────────────────────────────────────┘
function FeedScreen({ navigation }) {
  const { pins, toggle, isPinned } = usePins();

  const [signals,    setSig]   = useState([]);
  const [top,        setTop]   = useState([]);
  const [summary,    setSum]   = useState({});
  const [model,      setModel] = useState({});
  const [loading,    setLoad]  = useState(true);
  const [refreshing, setRef]   = useState(false);
  const [error,      setErr]   = useState(null);
  const [filterSig,  setFS]    = useState('All');
  const [filterSec,  setFSec]  = useState('All');
  const [search,     setSearch]= useState('');

  const load = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRef(true) : setLoad(true);
      setErr(null);
      const [s, tp, sm, m] = await Promise.all([
        API.signals(), API.top(10), API.summary(), API.model(),
      ]);
      setSig(s.data   || []);
      setTop(tp.data  || []);
      setSum(sm.data  || {});
      setModel(m.data || {});
    } catch {
      setErr(
        `⚠️ Cannot reach the API.\n\n` +
        `Make sure:\n` +
        `1. FastAPI is running:\n   uvicorn src.api.main:app --host 0.0.0.0 --port 8000\n\n` +
        `2. Your IP in App.js (line 60):\n   ${API_BASE}\n\n` +
        `3. Phone and PC on same WiFi`
      );
    } finally { setLoad(false); setRef(false); }
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 60_000);
    return () => clearInterval(iv);
  }, [load]);

  const filtered = useMemo(() => {
    return [...signals]
      .sort((a, b) => (isPinned(b.ticker) ? 1 : 0) - (isPinned(a.ticker) ? 1 : 0))
      .filter(s => {
        if (filterSig !== 'All' && s.signal !== filterSig) return false;
        if (filterSec !== 'All' && sector(s.ticker || '') !== filterSec) return false;
        if (search) {
          const q = search.toLowerCase();
          return (
            (s.ticker || '').toLowerCase().includes(q) ||
            cn(s.ticker || '').toLowerCase().includes(q) ||
            (s.headline || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [signals, filterSig, filterSec, search, pins]);

  const strongAlerts = useMemo(
    () => top.filter(t => (t.confidence || 0) > 0.68),
    [top]
  );

  if (loading) return <Spinner text="Loading signals…" />;

  const ListHeader = () => (
    <View>
      {/* ── Top bar ── */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: T.surface }}>
        <View style={s.topBar}>
          <View>
            <View style={s.logoRow}>
              <View style={s.logoMark}>
                <Text style={s.logoText}>AL</Text>
              </View>
              <Text style={s.appName}>AlphaLens</Text>
              <View style={[s.statusDot,
                { backgroundColor: model.status === 'loaded' ? T.bull : T.bear }]} />
              <Text style={s.statusText}>
                {model.status === 'loaded' ? 'Live' : 'Offline'}
              </Text>
            </View>
            <Text style={s.appSub}>NSE · BSE Signal Intelligence</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('AI')} style={s.aiPill}>
            <Text style={s.aiPillText}>⚡ Ask AI</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* ── Stats row ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 10 }}>
        <StatBox label="Articles" value={summary.total  ?? 0} color={T.bright} />
        <StatBox label="Bullish"  value={summary.bullish?? 0} color={T.bull}   />
        <StatBox label="Bearish"  value={summary.bearish?? 0} color={T.bear}   />
        <StatBox label="Neutral"  value={summary.neutral?? 0} color={T.neut}   />
        {model.test_auc && (
          <StatBox label="Model AUC" value={model.test_auc} color={T.gold} />
        )}
      </ScrollView>

      {/* ── Pinned strip ── */}
      {pins.length > 0 && (
        <View style={s.pinnedBox}>
          <View style={s.pinnedHead}>
            <Text style={s.pinnedTitle}>📌  PINNED ({pins.length})</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Watchlist')}>
              <Text style={{ fontSize: 11, color: T.pin }}>Manage →</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}>
            {pins.map(t => {
              const row = signals.find(s => s.ticker === t);
              return (
                <TouchableOpacity key={t}
                  onPress={() => navigation.navigate('Company', { ticker: t })}
                  style={s.pinnedChip}>
                  <Avatar ticker={t} size={28} />
                  <Text style={s.pinnedChipName} numberOfLines={1}>{cn(t)}</Text>
                  {row
                    ? <Badge signal={row.signal} size="sm" />
                    : <Text style={{ fontSize: 9, color: T.muted }}>no data</Text>}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* ── Strong signal alerts ── */}
      {strongAlerts.length > 0 && (
        <View style={{ marginBottom: 6 }}>
          <SecTitle label="Strong signals today" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
            {strongAlerts.slice(0, 5).map((item, i) => (
              <TouchableOpacity key={i}
                onPress={() => navigation.navigate('Company', { ticker: item.ticker })}
                style={s.alertChip}>
                <View style={[s.alertDot, { backgroundColor: sigColor(item.signal || 'Neutral') }]} />
                <Text style={s.alertName} numberOfLines={1}>
                  {cn(item.ticker || '')}
                </Text>
                <Badge signal={item.signal || 'Neutral'} size="sm" />
                <Text style={[s.alertConf, { color: sigColor(item.signal || 'Neutral') }]}>
                  {fPct(item.confidence || 0.5)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* ── Search ── */}
      <View style={s.searchBar}>
        <Text style={{ fontSize: 16, color: T.muted }}>⌕</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search company, ticker, headline…"
          placeholderTextColor={T.muted}
          style={{ flex: 1, color: T.text, fontSize: 13 }}
        />
        {search !== '' && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={{ fontSize: 18, color: T.muted, paddingLeft: 4 }}>×</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ── Filters ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10, gap: 6 }}>
        {['All', 'Bullish', 'Bearish', 'Neutral'].map(f => (
          <Pill key={f} label={f} active={filterSig === f}
            color={f === 'Bullish' ? T.bull : f === 'Bearish' ? T.bear : f === 'Neutral' ? T.neut : null}
            onPress={() => setFS(f)} />
        ))}
        <View style={s.pillDivider} />
        {SECTORS.map(sec => (
          <Pill key={sec} label={sec} active={filterSec === sec}
            onPress={() => setFSec(sec)} />
        ))}
      </ScrollView>

      <SecTitle label={`${filtered.length} signal${filtered.length !== 1 ? 's' : ''}`} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      {error && <ErrCard message={error} onRetry={() => load()} />}
      <FlatList
        data={filtered}
        keyExtractor={(item, i) => `${item.ticker}-${i}`}
        renderItem={({ item }) => (
          <SigCard
            item={item}
            pinned={isPinned(item.ticker)}
            onPin={() => toggle(item.ticker)}
            onPress={() => navigation.navigate('Company', { ticker: item.ticker })}
          />
        )}
        ListHeaderComponent={<ListHeader />}
        ListEmptyComponent={
          !error && (
            <View style={s.emptyBox}>
              <Text style={s.emptyIcon}>◎</Text>
              <Text style={s.emptyTitle}>
                {search ? `No results for "${search}"` : 'No signals yet'}
              </Text>
              <Text style={s.emptySub}>
                {search
                  ? 'Try a different search term'
                  : 'Run seed_indian_data.py, restart the API, then pull to refresh'}
              </Text>
            </View>
          )
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)}
            tintColor={T.gold} colors={[T.gold]} />
        }
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

// ┌─────────────────────────────────────────────────────────────────┐
// │  🏢  SCREEN 2 — COMPANY DETAIL                                  │
// └─────────────────────────────────────────────────────────────────┘
function CompanyScreen({ route, navigation }) {
  const { ticker } = route.params;
  const { toggle, isPinned } = usePins();

  const [rows,    setRows]  = useState([]);
  const [loading, setLoad]  = useState(true);
  const [error,   setErr]   = useState(null);

  const load = useCallback(async () => {
    try {
      setLoad(true); setErr(null);
      const res = await API.signals({ ticker, limit: 20 });
      setRows(res.data || []);
    } catch {
      setErr(`Could not load data for ${ticker}`);
    } finally { setLoad(false); }
  }, [ticker]);

  useEffect(() => { load(); }, [load]);

  const pinned = isPinned(ticker);
  const latest = rows[0];
  const sig    = latest?.signal || 'Neutral';
  const conf   = latest?.confidence || latest?.importance || 0.5;
  const ret    = latest?.return_24h ?? latest?.price_return_24h;
  const sec    = sector(ticker);
  const bull   = rows.filter(r => r.signal === 'Bullish').length;
  const bear   = rows.filter(r => r.signal === 'Bearish').length;
  const neut   = rows.filter(r => r.signal === 'Neutral').length;

  if (loading) return <Spinner text={`Loading ${cn(ticker)}…`} />;

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      {/* ── Header ── */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: T.surface }}>
        <View style={s.detailHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <Text style={{ fontSize: 18, color: T.sub }}>←</Text>
          </TouchableOpacity>
          <Avatar ticker={ticker} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: T.bright }}>
              {cn(ticker)}
            </Text>
            <Text style={{ fontSize: 10, color: T.dim, fontFamily: 'monospace', marginTop: 2 }}>
              {ticker}  ·  {sec}
            </Text>
          </View>
          <TouchableOpacity onPress={() => toggle(ticker)} style={[s.pinBtn,
            pinned && { borderColor: T.pinBd, backgroundColor: T.pinBg }]}>
            <Text style={{ fontSize: 12, fontWeight: '500', color: pinned ? T.pin : T.sub }}>
              {pinned ? '📌 Pinned' : '📍 Pin'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {error && <ErrCard message={error} onRetry={load} />}

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 48 }}>

        {/* ── Signal hero ── */}
        <View style={[s.hero, { backgroundColor: sigBg(sig), borderColor: sigBd(sig) }]}>
          <View>
            <Text style={s.heroLabel}>Current Signal</Text>
            <Badge signal={sig} size="lg" />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[s.heroProb, { color: sigColor(sig) }]}>
              {Math.round(conf * 100)}%
            </Text>
            <Text style={s.heroSub}>confidence</Text>
          </View>
        </View>

        {/* ── Stats ── */}
        <View style={{ flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 14 }}>
          <StatBox label="Articles"  value={rows.length}                         color={T.bright} />
          <StatBox label="24h Ret"   value={fRet(ret)} color={ret > 0 ? T.bull : ret < 0 ? T.bear : T.sub} />
          <StatBox label="Bull / Bear" value={`${bull}↑  ${bear}↓`}             color={T.gold}  />
        </View>

        {/* ── Signal distribution bar ── */}
        {rows.length > 0 && (
          <View style={{ marginHorizontal: 16, marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', height: 8, borderRadius: 4,
              overflow: 'hidden', backgroundColor: T.border }}>
              <View style={{ flex: bull || 0.01, backgroundColor: T.bull, opacity: 0.85 }} />
              <View style={{ flex: neut || 0.01, backgroundColor: T.neut, opacity: 0.65 }} />
              <View style={{ flex: bear || 0.01, backgroundColor: T.bear, opacity: 0.85 }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
              <Text style={{ fontSize: 10, color: T.bull }}>{bull} Bullish</Text>
              <Text style={{ fontSize: 10, color: T.neut }}>{neut} Neutral</Text>
              <Text style={{ fontSize: 10, color: T.bear }}>{bear} Bearish</Text>
            </View>
          </View>
        )}

        {/* ── Recent signals ── */}
        {rows.length > 0 && (
          <View>
            <SecTitle label={`Recent signals (${rows.length})`} />
            {rows.slice(0, 5).map((item, i) => (
              <View key={i} style={{
                paddingHorizontal: 16, paddingVertical: 13,
                borderBottomWidth: i < 4 ? 1 : 0, borderBottomColor: T.border,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 }}>
                  <Badge signal={item.signal || 'Neutral'} size="sm" />
                  <Text style={{ fontSize: 10, color: T.muted, fontFamily: 'monospace' }}>
                    {fPct(item.confidence || 0.5)}
                  </Text>
                  {item.return_24h != null && (
                    <Text style={{ fontSize: 11, fontWeight: '700', fontFamily: 'monospace',
                      color: item.return_24h > 0 ? T.bull : item.return_24h < 0 ? T.bear : T.sub }}>
                      {fRet(item.return_24h)}
                    </Text>
                  )}
                  <Text style={{ fontSize: 10, color: T.muted, marginLeft: 'auto' }}>
                    {fAgo(item.published_at)}
                  </Text>
                </View>
                <Text style={{ fontSize: 13, color: T.sub, lineHeight: 19 }} numberOfLines={3}>
                  {item.headline || '—'}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Ask AI ── */}
        <View style={{ marginHorizontal: 16, marginTop: 8 }}>
          <SecTitle label={`Ask AI about ${cn(ticker)}`} />
          {[
            `Explain the ${sig} signal on ${cn(ticker)} — what does it mean for investors?`,
            `What are the key risks for ${cn(ticker)} right now?`,
            `Compare ${cn(ticker)} to other ${sec} sector stocks`,
            `What price catalysts should I watch for ${cn(ticker)} next quarter?`,
          ].map((q, i) => (
            <TouchableOpacity key={i}
              onPress={() => navigation.navigate('AI', { initialMsg: q })}
              style={s.aiRow}>
              <Text style={{ flex: 1, fontSize: 13, color: T.sub, lineHeight: 18 }}>{q}</Text>
              <Text style={{ fontSize: 16, color: T.gold, marginLeft: 8 }}>↗</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

// ┌─────────────────────────────────────────────────────────────────┐
// │  ⭐  SCREEN 3 — WATCHLIST                                       │
// └─────────────────────────────────────────────────────────────────┘
function WatchlistScreen({ navigation }) {
  const { pins, toggle, isPinned } = usePins();

  const [signals,    setSig]  = useState([]);
  const [loading,    setLoad] = useState(true);
  const [refreshing, setRef]  = useState(false);
  const [filterSec,  setFSec] = useState('All');

  const load = useCallback(async (isRef = false) => {
    try {
      isRef ? setRef(true) : setLoad(true);
      const res = await API.signals({ limit: 200 });
      setSig(res.data || []);
    } catch {} finally { setLoad(false); setRef(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const getRow = t => signals.find(s => s.ticker === t);

  const visible = useMemo(() => [
    ...pins,
    ...ALL_TICKERS.filter(t => !isPinned(t)),
  ].filter(t => filterSec === 'All' || sector(t) === filterSec), [pins, filterSec]);

  if (loading) return <Spinner />;

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <FlatList
        data={visible}
        keyExtractor={t => t}
        ListHeaderComponent={(
          <View>
            <SafeAreaView edges={['top']} style={{ backgroundColor: T.surface }}>
              <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 }}>
                <Text style={{ fontSize: 22, fontWeight: '700', color: T.bright, marginBottom: 3 }}>
                  Watchlist
                </Text>
                <Text style={{ fontSize: 13, color: T.dim }}>
                  {ALL_TICKERS.length} companies  ·  {pins.length} pinned  ·  ★ to pin
                </Text>
              </View>
            </SafeAreaView>

            {pins.length === 0 && (
              <View style={s.noPinBox}>
                <Text style={{ fontSize: 13, color: T.dim, lineHeight: 20, textAlign: 'center' }}>
                  📍  No pins yet{'\n'}Tap ★ on any company to track it here
                </Text>
              </View>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10, gap: 6, paddingTop: 4 }}>
              {SECTORS.map(sec => (
                <Pill key={sec} label={sec} active={filterSec === sec}
                  onPress={() => setFSec(sec)} />
              ))}
            </ScrollView>

            <SecTitle label={`${visible.length} companies`} />
          </View>
        )}
        renderItem={({ item: ticker }) => {
          const row    = getRow(ticker);
          const pinned = isPinned(ticker);
          const ret    = row?.return_24h ?? row?.price_return_24h;
          return (
            <TouchableOpacity
              onPress={() => navigation.navigate('Company', { ticker })}
              activeOpacity={0.7}
              style={[s.watchRow, pinned && { backgroundColor: T.pin + '08' }]}>
              <Avatar ticker={ticker} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '600',
                  color: pinned ? T.pin : T.bright, marginBottom: 2 }}>
                  {cn(ticker)}
                </Text>
                <Text style={{ fontSize: 10, color: T.dim, fontFamily: 'monospace' }}>
                  {ticker}  ·  {sector(ticker)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                {row
                  ? <Badge signal={row.signal} size="sm" />
                  : <Text style={{ fontSize: 11, color: T.muted }}>—</Text>}
                {ret != null && (
                  <Text style={{ fontSize: 11, fontWeight: '700', fontFamily: 'monospace',
                    color: ret > 0 ? T.bull : ret < 0 ? T.bear : T.muted }}>
                    {fRet(ret)}
                  </Text>
                )}
              </View>
              <TouchableOpacity onPress={() => toggle(ticker)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Text style={{ fontSize: 20, color: T.gold, opacity: pinned ? 1 : 0.22 }}>★</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: T.border, marginHorizontal: 16 }} />
        )}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)}
            tintColor={T.gold} colors={[T.gold]} />
        }
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

// ┌─────────────────────────────────────────────────────────────────┐
// │  ⚡  SCREEN 4 — AI CHAT                                         │
// └─────────────────────────────────────────────────────────────────┘
const QUICK_PROMPTS = [
  { e: '📊', l: 'Market overview',   t: 'Which sectors are showing bullish signals right now in Indian markets?' },
  { e: '🏦', l: 'Best bank stock',   t: 'Which Indian banking stock has the strongest signal right now?' },
  { e: '⚠️', l: 'Biggest risks',    t: 'What are the biggest risk signals to watch in Indian markets this week?' },
  { e: '🛡️', l: 'Defence sector',   t: 'What is the current signal strength for HAL, BEL, and BHEL?' },
  { e: '💊', l: 'Pharma watch',      t: 'Any strong Pharma signals right now? FDA approvals or earnings news?' },
  { e: '📈', l: 'IT sector',         t: 'Is the Indian IT sector overall bullish or bearish right now?' },
  { e: '💡', l: 'Hidden pick',       t: 'Which Indian stock has an unusually strong signal most investors are missing?' },
  { e: '🔄', l: 'Sector rotation',   t: 'Is there any evidence of sector rotation happening in Indian markets?' },
];

function AIScreen({ route, navigation }) {
  const initMsg = route?.params?.initialMsg || '';
  const [msgs,    setMsgs]  = useState([]);
  const [input,   setInput] = useState('');
  const [loading, setLoad]  = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem('faa_chat')
      .then(v => { if (v) setMsgs(JSON.parse(v)); })
      .catch(() => {});
  }, []);

  useEffect(() => { if (initMsg) setInput(initMsg); }, [initMsg]);

  const saveChat = msgs => {
    const trimmed = msgs.slice(-40);
    setMsgs(trimmed);
    AsyncStorage.setItem('faa_chat', JSON.stringify(trimmed)).catch(() => {});
  };

  const scrollEnd = () =>
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);

  const send = useCallback(async (text) => {
    const q = (text || input).trim();
    if (!q || loading) return;

    setInput('');
    const userMsg = { role: 'user', content: q, ts: Date.now() };
    const updated = [...msgs, userMsg];
    saveChat(updated);
    setLoad(true);
    scrollEnd();

    try {
      const QUESTION_WORDS = [
        'what', 'how', 'which', 'tell', 'give', 'compare',
        'is', 'are', 'can', 'why', 'should', 'show', 'explain', 'does', 'will',
      ];
      const isQuestion =
        QUESTION_WORDS.some(w => q.toLowerCase().startsWith(w)) ||
        q.endsWith('?') ||
        q.length < 40;

      let reply = '';

      if (!isQuestion) {
        // Headline → run analyze pipeline
        const r = await API.analyze(q);
        const d = r.data;
        const prob = Math.round((d.impact_probability || 0.5) * 100);
        reply = [
          `📊  Signal: ${d.signal}  ·  ${prob}% confidence`,
          '',
          `Sentiment:   ${d.sentiment}`,
          `Event type:  ${(d.event_type || 'general').replace(/_/g, ' ')}`,
          `Sent. score: ${d.sentiment_score ?? '—'}`,
          '',
          'Key drivers:',
          ...(d.drivers || ['No drivers detected']).map(dr => `• ${dr}`),
          '',
          `This is a ${(d.signal || '').toLowerCase()} signal with ${prob}% impact probability.`,
        ].join('\n');
      } else {
        // General question → get live context
        const [sm, tp] = await Promise.all([
          API.summary().catch(() => ({ data: {} })),
          API.top(5).catch(()   => ({ data: [] })),
        ]);
        const d = sm.data || {};
        const topStr = (tp.data || []).slice(0, 5)
          .map(x => `${cn(x.ticker || '')} (${x.signal} ${Math.round((x.confidence || 0.5) * 100)}%)`)
          .join(', ');

        reply = [
          'Based on current AlphaLens data:',
          '',
          `• Total articles:  ${d.total  || 0}`,
          `• Bullish signals: ${d.bullish || 0}`,
          `• Bearish signals: ${d.bearish || 0}`,
          `• Neutral signals: ${d.neutral || 0}`,
          `• Avg 24h return:  ${d.avg_return != null ? fRet(d.avg_return) : '—'}`,
          `• Top signals:     ${topStr || 'none yet'}`,
          '',
          'Paste any headline and I\'ll run full FinBERT + XGBoost analysis on it.',
        ].join('\n');
      }

      saveChat([...updated, { role: 'assistant', content: reply, ts: Date.now() }]);

    } catch {
      saveChat([...updated, {
        role: 'assistant',
        content: [
          `⚠️  Cannot reach API at ${API_BASE}`,
          '',
          'Check:',
          '• FastAPI is running on port 8000',
          '• Correct IP address in App.js',
          '• Phone and PC on same WiFi',
        ].join('\n'),
        ts: Date.now(),
      }]);
    }

    setLoad(false);
    scrollEnd();
  }, [input, msgs, loading]);

  const MsgBubble = ({ item }) => {
    const isUser = item.role === 'user';
    return (
      <View style={{ marginBottom: 14, alignItems: isUser ? 'flex-end' : 'flex-start' }}>
        <View style={[s.bubble,
          isUser ? s.bubbleUser : s.bubbleAI]}>
          {item.content.split('\n').map((line, i) => {
            if (!line.trim()) return <View key={i} style={{ height: 5 }} />;
            if (line.startsWith('• ')) return (
              <View key={i} style={{ flexDirection: 'row', gap: 8, marginVertical: 2 }}>
                <Text style={{ fontSize: 13, color: isUser ? '#100800' : T.gold, lineHeight: 19 }}>›</Text>
                <Text style={{ fontSize: 13, lineHeight: 19, flex: 1,
                  color: isUser ? '#100800' : T.text }}>{line.slice(2)}</Text>
              </View>
            );
            const bold = line.startsWith('📊') || line.startsWith('Based');
            return (
              <Text key={i} style={{ fontSize: 13, lineHeight: 19,
                color: isUser ? '#100800' : T.text,
                fontWeight: bold ? '700' : '400' }}>
                {line}
              </Text>
            );
          })}
        </View>
        <Text style={{ fontSize: 10, color: T.muted, marginTop: 3,
          paddingHorizontal: 2, textAlign: isUser ? 'right' : 'left' }}>
          {isUser ? 'You' : 'AlphaLens AI'}  ·  {fAgo(item.ts)}
        </Text>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}>

      {/* ── Header ── */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: T.surface }}>
        <View style={s.chatHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <Text style={{ fontSize: 18, color: T.sub }}>←</Text>
          </TouchableOpacity>
          <View style={s.aiAvatar}>
            <Text style={{ fontSize: 16 }}>⚡</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: T.bright }}>
              AlphaLens AI
            </Text>
            <Text style={{ fontSize: 10, color: T.dim, marginTop: 1 }}>
              Ask questions · paste headlines to analyze
            </Text>
          </View>
          {msgs.length > 0 && (
            <TouchableOpacity onPress={() => {
              setMsgs([]);
              AsyncStorage.removeItem('faa_chat').catch(() => {});
            }}>
              <Text style={{ fontSize: 12, color: T.muted, padding: 4 }}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      {/* ── Content: prompts or messages ── */}
      {msgs.length === 0 ? (
        <ScrollView style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}>
          <Text style={s.introText}>
            I have live access to your AlphaLens signals.{'\n'}
            Ask anything about Indian markets, or paste a headline for instant analysis.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {QUICK_PROMPTS.map((p, i) => (
              <TouchableOpacity key={i} onPress={() => send(p.t)} style={s.promptChip}>
                <Text style={{ fontSize: 18 }}>{p.e}</Text>
                <Text style={{ fontSize: 12, color: T.sub, flex: 1, lineHeight: 17 }}>{p.l}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      ) : (
        <FlatList
          ref={listRef}
          data={msgs}
          keyExtractor={(_, i) => i.toString()}
          renderItem={({ item }) => <MsgBubble item={item} />}
          contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={scrollEnd}
          ListFooterComponent={
            loading && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 }}>
                <ActivityIndicator size="small" color={T.gold} />
                <Text style={{ fontSize: 12, color: T.dim }}>Analyzing…</Text>
              </View>
            )
          }
        />
      )}

      {/* ── Input bar ── */}
      <View style={s.inputBar}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask anything or paste a headline…"
          placeholderTextColor={T.muted}
          style={s.inputField}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          onPress={() => send()}
          disabled={!input.trim() || loading}
          style={[s.sendBtn, input.trim() && { backgroundColor: T.gold, borderColor: T.gold }]}>
          <Text style={[s.sendIcon, input.trim() && { color: '#100800' }]}>↑</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ┌─────────────────────────────────────────────────────────────────┐
// │  🗺️  NAVIGATION SETUP                                           │
// └─────────────────────────────────────────────────────────────────┘
const Tab   = createBottomTabNavigator();
const Stack = createStackNavigator();

const TabIcon = ({ emoji, label, focused }) => (
  <View style={{ alignItems: 'center', gap: 2 }}>
    <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.35 }}>{emoji}</Text>
    <Text style={{ fontSize: 10, fontWeight: '600', letterSpacing: 0.3,
      color: focused ? T.gold : T.muted }}>{label}</Text>
  </View>
);

function FeedStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: T.bg } }}>
      <Stack.Screen name="FeedMain"  component={FeedScreen}    />
      <Stack.Screen name="Company"   component={CompanyScreen} />
      <Stack.Screen name="AI"        component={AIScreen}      />
    </Stack.Navigator>
  );
}

function WatchStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: T.bg } }}>
      <Stack.Screen name="WatchMain" component={WatchlistScreen} />
      <Stack.Screen name="Company"   component={CompanyScreen}   />
    </Stack.Navigator>
  );
}

function AIStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: T.bg } }}>
      <Stack.Screen name="AIMain" component={AIScreen} />
    </Stack.Navigator>
  );
}

// ┌─────────────────────────────────────────────────────────────────┐
// │  🛡️  ERROR BOUNDARY                                             │
// └─────────────────────────────────────────────────────────────────┘
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(e) { return { hasError: true, error: e }; }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, backgroundColor: T.bg, alignItems: 'center',
          justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontSize: 48, marginBottom: 16 }}>⚠️</Text>
          <Text style={{ fontSize: 18, fontWeight: '700', color: T.bear,
            marginBottom: 12, textAlign: 'center' }}>Something went wrong</Text>
          <Text style={{ fontSize: 12, color: T.sub, textAlign: 'center',
            lineHeight: 20, marginBottom: 24 }}>
            {String(this.state.error?.message || this.state.error)}
          </Text>
          <TouchableOpacity
            onPress={() => this.setState({ hasError: false, error: null })}
            style={{ backgroundColor: T.gold, borderRadius: 10,
              paddingHorizontal: 24, paddingVertical: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#100800' }}>Tap to retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

// ┌─────────────────────────────────────────────────────────────────┐
// │  🎨  STYLESHEET                                                  │
// └─────────────────────────────────────────────────────────────────┘
const s = StyleSheet.create({
  // Top bar
  topBar:        { flexDirection:'row', justifyContent:'space-between', alignItems:'center',
                   paddingHorizontal:16, paddingTop:8, paddingBottom:12 },
  logoRow:       { flexDirection:'row', alignItems:'center', gap:9, marginBottom:3 },
  logoMark:      { width:28, height:28, borderRadius:7, backgroundColor:T.gold,
                   alignItems:'center', justifyContent:'center' },
  logoText:      { fontSize:11, fontWeight:'800', color:'#100800' },
  appName:       { fontSize:17, fontWeight:'700', color:T.bright },
  appSub:        { fontSize:10, color:T.muted },
  statusDot:     { width:7, height:7, borderRadius:4 },
  statusText:    { fontSize:11, color:T.dim },
  aiPill:        { backgroundColor:T.gold, paddingHorizontal:16, paddingVertical:9,
                   borderRadius:9 },
  aiPillText:    { fontSize:13, fontWeight:'700', color:'#100800' },

  // Pinned
  pinnedBox:     { backgroundColor:T.pinBg, borderWidth:1, borderColor:T.pinBd,
                   borderRadius:12, margin:16, marginBottom:8, padding:12 },
  pinnedHead:    { flexDirection:'row', justifyContent:'space-between',
                   alignItems:'center', marginBottom:10 },
  pinnedTitle:   { fontSize:10, fontWeight:'700', color:T.pin, letterSpacing:0.8 },
  pinnedChip:    { backgroundColor:T.card, borderWidth:1, borderColor:T.border,
                   borderRadius:10, padding:10, alignItems:'center', gap:5, minWidth:90 },
  pinnedChipName:{ fontSize:11, fontWeight:'600', color:T.bright, textAlign:'center' },

  // Alert chips
  alertChip:     { backgroundColor:T.card, borderWidth:1, borderColor:T.border,
                   borderRadius:10, padding:12, flexDirection:'row',
                   alignItems:'center', gap:8, minWidth:200 },
  alertDot:      { width:8, height:8, borderRadius:4 },
  alertName:     { fontSize:13, fontWeight:'600', color:T.bright, flex:1 },
  alertConf:     { fontSize:12, fontWeight:'700', fontFamily:'monospace' },

  // Search
  searchBar:     { flexDirection:'row', alignItems:'center', backgroundColor:T.card,
                   borderWidth:1, borderColor:T.border, borderRadius:10,
                   marginHorizontal:16, marginTop:10, marginBottom:10,
                   paddingHorizontal:12, paddingVertical:10, gap:8 },

  // Pill divider
  pillDivider:   { width:1, height:24, backgroundColor:T.border,
                   marginHorizontal:2, alignSelf:'center' },

  // Empty state
  emptyBox:      { alignItems:'center', padding:48 },
  emptyIcon:     { fontSize:40, opacity:0.15, marginBottom:14 },
  emptyTitle:    { fontSize:16, fontWeight:'600', color:T.dim, marginBottom:6, textAlign:'center' },
  emptySub:      { fontSize:13, color:T.muted, textAlign:'center', lineHeight:20 },

  // Company detail
  detailHeader:  { flexDirection:'row', alignItems:'center', gap:10,
                   paddingHorizontal:14, paddingVertical:12,
                   borderBottomWidth:1, borderBottomColor:T.border },
  backBtn:       { width:36, height:36, borderRadius:9, backgroundColor:T.card,
                   borderWidth:1, borderColor:T.border,
                   alignItems:'center', justifyContent:'center' },
  pinBtn:        { borderWidth:1, borderColor:T.border, borderRadius:8,
                   paddingHorizontal:11, paddingVertical:7 },
  hero:          { margin:16, borderWidth:1, borderRadius:12, padding:18,
                   flexDirection:'row', justifyContent:'space-between', alignItems:'center' },
  heroLabel:     { fontSize:10, color:T.dim, letterSpacing:0.8,
                   textTransform:'uppercase', marginBottom:9 },
  heroProb:      { fontSize:42, fontWeight:'700', fontFamily:'monospace', lineHeight:46 },
  heroSub:       { fontSize:11, color:T.dim },
  aiRow:         { backgroundColor:T.card, borderWidth:1, borderColor:T.border,
                   borderRadius:9, padding:13, marginBottom:9,
                   flexDirection:'row', alignItems:'center' },

  // Watchlist
  watchRow:      { flexDirection:'row', alignItems:'center', gap:12,
                   paddingHorizontal:16, paddingVertical:13 },
  noPinBox:      { margin:16, padding:16, backgroundColor:T.card,
                   borderWidth:1, borderColor:T.border, borderRadius:12 },

  // AI Chat
  chatHeader:    { flexDirection:'row', alignItems:'center', gap:10,
                   paddingHorizontal:14, paddingVertical:12,
                   borderBottomWidth:1, borderBottomColor:T.border },
  aiAvatar:      { width:34, height:34, borderRadius:9, backgroundColor:T.goldBg,
                   borderWidth:1, borderColor:T.goldBd,
                   alignItems:'center', justifyContent:'center' },
  introText:     { fontSize:13, color:T.sub, lineHeight:20, marginBottom:18 },
  promptChip:    { width:'48%', backgroundColor:T.card, borderWidth:1, borderColor:T.border,
                   borderRadius:10, padding:12, flexDirection:'row', alignItems:'center', gap:9 },
  bubble:        { maxWidth:'88%', borderRadius:14, padding:13,
                   borderWidth:1 },
  bubbleUser:    { backgroundColor:T.gold, borderColor:T.gold+'50',
                   borderTopRightRadius:2 },
  bubbleAI:      { backgroundColor:T.card, borderColor:T.border,
                   borderTopLeftRadius:2 },
  inputBar:      { flexDirection:'row', alignItems:'flex-end', gap:8,
                   padding:12, paddingBottom:Platform.OS==='android'?16:28,
                   borderTopWidth:1, borderTopColor:T.border,
                   backgroundColor:T.surface },
  inputField:    { flex:1, backgroundColor:T.card, borderWidth:1, borderColor:T.border,
                   borderRadius:12, paddingHorizontal:13, paddingVertical:11,
                   color:T.text, fontSize:13, maxHeight:100, lineHeight:19 },
  sendBtn:       { width:44, height:44, borderRadius:12, backgroundColor:T.card,
                   borderWidth:1, borderColor:T.border,
                   alignItems:'center', justifyContent:'center' },
  sendIcon:      { fontSize:18, fontWeight:'700', color:T.muted },
});

// ┌─────────────────────────────────────────────────────────────────┐
// │  🚀  ROOT EXPORT                                                 │
// └─────────────────────────────────────────────────────────────────┘
export default function App() {
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StatusBar barStyle="light-content" backgroundColor={T.bg} />
          <NavigationContainer
            theme={{
              dark: true,
              colors: {
                primary:      T.gold,
                background:   T.bg,
                card:         T.surface,
                text:         T.bright,
                border:       T.border,
                notification: T.bear,
              },
            }}
          >
            <Tab.Navigator
              screenOptions={{
                headerShown:     false,
                tabBarShowLabel: false,
                tabBarStyle: {
                  backgroundColor: T.surface,
                  borderTopColor:  T.border,
                  borderTopWidth:  1,
                  elevation:       0,
                  height:     Platform.OS === 'android' ? 64 : 82,
                  paddingBottom:   Platform.OS === 'android' ? 10 : 22,
                  paddingTop:      10,
                },
              }}
            >
              <Tab.Screen
                name="Feed"
                component={FeedStack}
                options={{ tabBarIcon: ({ focused }) =>
                  <TabIcon emoji="📡" label="Signals" focused={focused} /> }}
              />
              <Tab.Screen
                name="Watchlist"
                component={WatchStack}
                options={{ tabBarIcon: ({ focused }) =>
                  <TabIcon emoji="⭐" label="Watchlist" focused={focused} /> }}
              />
              <Tab.Screen
                name="AskAI"
                component={AIStack}
                options={{
                  tabBarIcon: ({ focused }) => (
                    <View style={{
                      width: 50, height: 50, borderRadius: 14, marginBottom: 10,
                      backgroundColor: focused ? T.gold : T.card,
                      borderWidth: 1, borderColor: focused ? T.gold : T.border,
                      alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Text style={{ fontSize: 22 }}>⚡</Text>
                    </View>
                  ),
                }}
              />
            </Tab.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}