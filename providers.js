/* US provider market database (residential TV / internet / phone / mobile / security).
   cat: cable | telco | satellite | fwa | live | stream | mobile | voip | security
   svc: services they sell → tv, internet, phone, mobile, streaming, security
   aka: spoken aliases / old brand names (matched in the live transcript)
   cs : true = ambiguous common word, only matched when capitalised
   Researched from public market/coverage lists (2026): subscriber rankings, FCC-based
   BroadbandNow / ISP Reports / Dgtl Infra lists, Wikipedia list of US broadband providers. */
window.PROVIDERS = [
  /* ── Big cable ── */
  { name:'Xfinity',  color:'#7c5cff', cat:['cable'], svc:['tv','internet','phone','mobile','security'], aka:['comcast','x finity','xfinity mobile','xfinity home'], note:'Comcast' },
  { name:'Spectrum', color:'#2f7cf6', cat:['cable'], svc:['tv','internet','phone','mobile'], aka:['charter','charter spectrum','time warner cable','time warner','bright house','spectrum mobile'], note:'Charter · ex-Time Warner Cable' },
  { name:'Cox',      color:'#f97316', cat:['cable'], svc:['tv','internet','phone','mobile','security'], aka:['cox communications','cox cable','cox mobile'], note:'Merging with Charter', cs:true },
  { name:'Optimum',  color:'#facc15', cat:['cable'], svc:['tv','internet','phone','mobile'], aka:['altice','suddenlink','cablevision','optimum fiber'], note:'Altice · ex-Suddenlink/Cablevision' },
  { name:'Mediacom', color:'#ef4444', cat:['cable'], svc:['tv','internet','phone'], aka:['media com'] },
  { name:'Sparklight', color:'#f59e0b', cat:['cable'], svc:['tv','internet','phone'], aka:['spark light','cable one'], note:'Cable One' },
  { name:'Breezeline', color:'#06b6d4', cat:['cable'], svc:['tv','internet','phone'], aka:['breeze line','atlantic broadband'], note:'ex-Atlantic Broadband' },
  { name:'WOW!',     color:'#84cc16', cat:['cable'], svc:['tv','internet','phone'], aka:['wide open west','wideopenwest','wow internet'], note:'WideOpenWest' },
  { name:'Astound',  color:'#a855f7', cat:['cable'], svc:['tv','internet','phone'], aka:['astound broadband','rcn','grande communications','wave broadband','enteract','entouch'], note:'ex-RCN / Grande / Wave' },
  { name:'Armstrong',color:'#0ea5e9', cat:['cable'], svc:['tv','internet','phone'], aka:['armstrong cable','zito'], cs:true },
  { name:'Midco',    color:'#22c55e', cat:['cable'], svc:['tv','internet','phone'], aka:['midcontinent','midco'] },
  { name:'Buckeye Broadband', color:'#dc2626', cat:['cable'], svc:['tv','internet','phone'], aka:['buckeye'] },
  { name:'Blue Ridge', color:'#3b82f6', cat:['cable'], svc:['tv','internet','phone'], aka:['blue ridge communications'], cs:true },
  { name:'Hotwire',  color:'#fb7185', cat:['cable'], svc:['tv','internet','phone'], aka:['hotwire communications'] },
  { name:'GCI',      color:'#14b8a6', cat:['cable','telco'], svc:['tv','internet','phone','mobile'], aka:['general communication inc','gci alaska'], note:'Alaska' },
  { name:'Vyve Broadband', color:'#8b5cf6', cat:['cable'], svc:['tv','internet','phone'], aka:['vyve'] },

  /* ── Telco & fiber ── */
  { name:'AT&T',     color:'#00a8e0', cat:['telco','fwa','mobile'], svc:['internet','phone','mobile','tv'], aka:['at&t','at and t','a t and t','att','at&t fiber','internet air','uverse','u-verse'], note:'Fiber · Internet Air · wireless' },
  { name:'Verizon',  color:'#ee0000', cat:['telco','fwa','mobile'], svc:['internet','phone','mobile','tv'], aka:['verizon fios','fios','verizon wireless','5g home','lte home','verizon home internet'], note:'Fios · 5G Home · wireless' },
  { name:'Frontier', color:'#ff4a3d', cat:['telco'], svc:['internet','phone','tv'], aka:['frontier fiber','frontier communications'], note:'Fiber', cs:true },
  { name:'Lumen',    color:'#1d4ed8', cat:['telco'], svc:['internet','phone'], aka:['centurylink','century link','quantum fiber','embarq'], note:'ex-CenturyLink · Quantum Fiber' },
  { name:'Brightspeed', color:'#f43f5e', cat:['telco'], svc:['internet','phone'], aka:['bright speed'], note:'ex-Lumen rural' },
  { name:'Kinetic',  color:'#10b981', cat:['telco'], svc:['internet','phone','tv'], aka:['windstream','kinetic by windstream'], note:'Windstream', cs:true },
  { name:'altafiber',color:'#0ea5e9', cat:['telco'], svc:['internet','phone','tv','mobile'], aka:['alta fiber','cincinnati bell','hawaiian telcom'], note:'ex-Cincinnati Bell' },
  { name:'Ziply Fiber', color:'#22d3ee', cat:['telco'], svc:['internet','phone'], aka:['ziply','frontier northwest'], note:'Pacific Northwest' },
  { name:'GFiber',   color:'#34a853', cat:['telco'], svc:['internet'], aka:['google fiber','g fiber','gfiber'], note:'Google Fiber' },
  { name:'TDS Telecom', color:'#2563eb', cat:['telco'], svc:['internet','phone','tv'], aka:['tds','tds fiber'] },
  { name:'Fidium Fiber', color:'#7c3aed', cat:['telco'], svc:['internet','phone'], aka:['fidium','consolidated communications','consolidated'] },
  { name:'Metronet', color:'#0891b2', cat:['telco'], svc:['internet'], aka:['metro net'], note:'Fiber' },
  { name:'Ting Internet', color:'#f59e0b', cat:['telco'], svc:['internet'], aka:['ting fiber','ting'], cs:true },
  { name:'Allo Fiber', color:'#16a34a', cat:['telco'], svc:['internet','phone','tv'], aka:['allo','allo communications'] },
  { name:'Surf Internet', color:'#0284c7', cat:['telco'], svc:['internet'], aka:['surf fiber'] },
  { name:'Hargray', color:'#b91c1c', cat:['telco'], svc:['internet','tv','phone'], aka:['hargray communications'] },
  { name:'Race Communications', color:'#65a30d', cat:['telco'], svc:['internet','phone'], aka:['race fiber'] },

  /* ── Satellite TV / internet ── */
  { name:'DIRECTV',  color:'#00a3e0', cat:['satellite','live'], svc:['tv','streaming'], aka:['direct tv','directtv','direct t v','directv stream','direct tv stream'], note:'Satellite + Stream' },
  { name:'DISH',     color:'#e11d48', cat:['satellite'], svc:['tv','internet'], aka:['dish network','dish tv','dish anywhere','dish fiber'], note:'EchoStar', cs:true },
  { name:'Starlink', color:'#e5e7eb', cat:['satellite'], svc:['internet'], aka:['star link','spacex internet'], note:'SpaceX' },
  { name:'Viasat',   color:'#2dd4bf', cat:['satellite'], svc:['internet'], aka:['via sat','exede','viasat internet'] },
  { name:'HughesNet',color:'#ea580c', cat:['satellite'], svc:['internet'], aka:['hughes net','hughes','hughesnet fusion'] },
  { name:'Amazon Kuiper', color:'#f59e0b', cat:['satellite'], svc:['internet'], aka:['kuiper','amazon leo'] },

  /* ── Fixed wireless ── */
  { name:'T-Mobile Home Internet', color:'#e20074', cat:['fwa'], svc:['internet'], aka:['t-mobile home internet','tmobile home internet','t mobile home internet','t-mobile 5g home'], note:'5G fixed wireless' },
  { name:'Rise Broadband', color:'#0d9488', cat:['fwa'], svc:['internet'], aka:['rise'], cs:true },
  { name:'Nextlink', color:'#2563eb', cat:['fwa'], svc:['internet'], aka:['next link','nextlink internet'] },
  { name:'Starry',   color:'#ec4899', cat:['fwa'], svc:['internet'], aka:['starry internet'] },

  /* ── Live TV & streaming ── */
  { name:'YouTube TV', color:'#ff0033', cat:['live'], svc:['tv','streaming'], aka:['youtube tv','you tube tv','yt tv'] },
  { name:'Hulu + Live TV', color:'#1ce783', cat:['live','stream'], svc:['tv','streaming'], aka:['hulu live','hulu plus live tv','hulu with live tv','hulu live tv','hulu'] },
  { name:'Sling TV', color:'#2563eb', cat:['live'], svc:['tv','streaming'], aka:['sling tv','sling'], cs:true },
  { name:'Fubo',     color:'#fa4616', cat:['live'], svc:['tv','streaming'], aka:['fubo tv','fubotv','fubo'] },
  { name:'Philo',    color:'#a855f7', cat:['live'], svc:['tv','streaming'], aka:['philo tv'], cs:true },
  { name:'Frndly TV',color:'#fb923c', cat:['live'], svc:['tv','streaming'], aka:['frndly','friendly tv'] },
  { name:'Netflix',  color:'#e50914', cat:['stream'], svc:['streaming'], aka:['netflix'] },
  { name:'Disney+',  color:'#113ccf', cat:['stream'], svc:['streaming'], aka:['disney plus','disney+'] },
  { name:'Max',      color:'#6d28d9', cat:['stream'], svc:['streaming'], aka:['hbo max','hbo'], note:'HBO Max', cs:true },
  { name:'Peacock',  color:'#facc15', cat:['stream'], svc:['streaming'], aka:['peacock tv','peacock'] },
  { name:'Paramount+', color:'#2563eb', cat:['stream'], svc:['streaming'], aka:['paramount plus','paramount+'] },
  { name:'Apple TV+', color:'#d1d5db', cat:['stream'], svc:['streaming'], aka:['apple tv plus','apple tv+','apple tv'] },
  { name:'Prime Video', color:'#38bdf8', cat:['stream'], svc:['streaming'], aka:['amazon prime video','prime video','amazon prime'] },

  /* ── Mobile ── */
  { name:'T-Mobile', color:'#e20074', cat:['mobile','fwa'], svc:['mobile','internet'], aka:['t-mobile','t mobile','tmobile','sprint'], note:'incl. Sprint' },
  { name:'US Cellular', color:'#0ea5e9', cat:['mobile'], svc:['mobile'], aka:['u.s. cellular','us cellular','uscellular'], note:'Now T-Mobile' },
  { name:'Cricket Wireless', color:'#16a34a', cat:['mobile'], svc:['mobile'], aka:['cricket'], cs:true },
  { name:'Metro by T-Mobile', color:'#a21caf', cat:['mobile'], svc:['mobile'], aka:['metropcs','metro pcs','metro by t-mobile','metro by tmobile'] },
  { name:'Boost Mobile', color:'#f97316', cat:['mobile'], svc:['mobile'], aka:['boost'], cs:true },
  { name:'Visible',  color:'#7c3aed', cat:['mobile'], svc:['mobile'], aka:['visible wireless','visible mobile'], cs:true },
  { name:'Mint Mobile', color:'#22c55e', cat:['mobile'], svc:['mobile'], aka:['mint'], cs:true },
  { name:'Straight Talk', color:'#2563eb', cat:['mobile'], svc:['mobile'], aka:['straight talk wireless'] },
  { name:'Tracfone', color:'#ef4444', cat:['mobile'], svc:['mobile'], aka:['trac fone','total wireless','simple mobile'] },
  { name:'Consumer Cellular', color:'#0369a1', cat:['mobile'], svc:['mobile'], aka:[] },
  { name:'Google Fi', color:'#4285f4', cat:['mobile'], svc:['mobile'], aka:['google fi wireless','project fi'] },
  { name:'US Mobile', color:'#14b8a6', cat:['mobile'], svc:['mobile'], aka:['us mobile'] },
  { name:'Tello',    color:'#06b6d4', cat:['mobile'], svc:['mobile'], aka:['tello mobile'] },

  /* ── Home phone / VoIP ── */
  { name:'Ooma',     color:'#2563eb', cat:['voip'], svc:['phone'], aka:['ooma telo'] },
  { name:'Vonage',   color:'#111827', cat:['voip'], svc:['phone'], aka:['vonage home phone'] },
  { name:'magicJack',color:'#f97316', cat:['voip'], svc:['phone'], aka:['magic jack'] },
  { name:'Lingo',    color:'#10b981', cat:['voip'], svc:['phone','internet'], aka:['lingo telecom'], cs:true },

  /* ── Home security ── */
  { name:'ADT',      color:'#1d4ed8', cat:['security'], svc:['security'], aka:['a d t','adt security'] },
  { name:'Vivint',   color:'#f59e0b', cat:['security'], svc:['security'], aka:['vivint smart home'] },
  { name:'Ring',     color:'#0ea5e9', cat:['security'], svc:['security'], aka:['ring alarm','ring doorbell'], cs:true },
  { name:'SimpliSafe', color:'#ef4444', cat:['security'], svc:['security'], aka:['simpli safe'] },
  { name:'Brinks Home', color:'#0f766e', cat:['security'], svc:['security'], aka:['brinks','brink\'s home'] },
  { name:'Frontpoint', color:'#84cc16', cat:['security'], svc:['security'], aka:['front point'] },
  { name:'Cove',     color:'#22d3ee', cat:['security'], svc:['security'], aka:['cove security'], cs:true },
];
window.PROVIDER_CATS = [
  ['all','All'], ['cable','Cable'], ['telco','Telco & fiber'], ['satellite','Satellite'],
  ['fwa','Fixed wireless'], ['live','Live TV'], ['stream','Streaming'], ['mobile','Mobile'],
  ['voip','Home phone'], ['security','Security'],
];

/* TV channels the customer may ask about.  cat: local | sports | news | ent | kids | premium | spanish
   Broadcast networks are carried as LOCAL stations (ABC/NBC/CBS/FOX/PBS/CW …).
   cs: ambiguous everyday word → only matched when capitalised. */
window.CHANNEL_CATS = {
  local:{ label:'Local', color:'#34d399' }, sports:{ label:'Sports', color:'#fb923c' }, news:{ label:'News', color:'#f87171' },
  ent:{ label:'Entertainment', color:'#a78bfa' }, kids:{ label:'Kids', color:'#f472b6' }, premium:{ label:'Premium', color:'#facc15' },
  spanish:{ label:'Spanish', color:'#22d3ee' }, other:{ label:'Other', color:'#94a3b8' },
};
window.CHANNELS = [
  /* local / broadcast */
  { name:'ABC', cat:'local', aka:['abc local','a b c'] }, { name:'NBC', cat:'local', aka:['n b c'] }, { name:'CBS', cat:'local', aka:['c b s'] },
  { name:'FOX', cat:'local', aka:['fox broadcast','fox local'], cs:true }, { name:'PBS', cat:'local', aka:['p b s'] }, { name:'The CW', cat:'local', aka:['cw','c w'] },
  { name:'Univision', cat:'spanish', aka:[] }, { name:'Telemundo', cat:'spanish', aka:[] }, { name:'Galavisión', cat:'spanish', aka:['galavision'] },
  { name:'ION', cat:'local', aka:['ion television','ion tv'] }, { name:'MeTV', cat:'local', aka:['me tv'] }, { name:'MyNetworkTV', cat:'local', aka:['my network tv'] },
  /* sports */
  { name:'ESPN', cat:'sports', aka:['e s p n','espn2','espn 2','espnu','espn news','espn plus','espn+','sec network','acc network'] },
  { name:'ESPN Deportes', cat:'spanish', aka:['espn deportes'] },
  { name:'Fox Sports 1', cat:'sports', aka:['fs1','fs 1','fox sports','fs2','fox sports 2'] },
  { name:'NFL Network', cat:'sports', aka:['nfl network','nfl redzone','red zone','redzone','nfl sunday ticket','sunday ticket'] },
  { name:'NBA TV', cat:'sports', aka:['nba tv','nba league pass'] }, { name:'MLB Network', cat:'sports', aka:['mlb network','mlb tv','mlb extra innings','extra innings'] },
  { name:'NHL Network', cat:'sports', aka:['nhl network','nhl center ice'] }, { name:'Golf Channel', cat:'sports', aka:['the golf channel'] },
  { name:'Tennis Channel', cat:'sports', aka:[] }, { name:'Big Ten Network', cat:'sports', aka:['big 10 network','btn'] },
  { name:'CBS Sports Network', cat:'sports', aka:['cbs sports'] }, { name:'Bally Sports', cat:'sports', aka:['bally','fanduel sports network','regional sports','rsn','yes network','msg network','nesn','root sports'] },
  { name:'TNT', cat:'sports', aka:['t n t'] }, { name:'TBS', cat:'ent', aka:['t b s'] },
  /* news */
  { name:'CNN', cat:'news', aka:['c n n','hln'] }, { name:'Fox News', cat:'news', aka:['fox news channel'] }, { name:'MSNBC', cat:'news', aka:['msnbc','ms nbc','msnow'] },
  { name:'CNBC', cat:'news', aka:['c n b c'] }, { name:'Newsmax', cat:'news', aka:['news max'] }, { name:'NewsNation', cat:'news', aka:['news nation'] },
  { name:'C-SPAN', cat:'news', aka:['c span','cspan'] }, { name:'Weather Channel', cat:'news', aka:['the weather channel'] }, { name:'Bloomberg', cat:'news', aka:['bloomberg tv'], cs:true },
  { name:'Fox Business', cat:'news', aka:[] }, { name:'BBC America', cat:'news', aka:[] }, { name:'OAN', cat:'news', aka:['one america news'] },
  /* entertainment */
  { name:'USA Network', cat:'ent', aka:[] }, { name:'AMC', cat:'ent', aka:['a m c'] }, { name:'FX', cat:'ent', aka:['f x','fxx'] }, { name:'Bravo', cat:'ent', aka:[], cs:true },
  { name:'E!', cat:'ent', aka:['e entertainment'], cs:true }, { name:'Comedy Central', cat:'ent', aka:[] }, { name:'Paramount Network', cat:'ent', aka:[] },
  { name:'Syfy', cat:'ent', aka:['sci fi channel','scifi channel'] }, { name:'TLC', cat:'ent', aka:['t l c'] }, { name:'Discovery', cat:'ent', aka:['discovery channel'], cs:true },
  { name:'Animal Planet', cat:'ent', aka:[] }, { name:'HGTV', cat:'ent', aka:['h g t v'] }, { name:'Food Network', cat:'ent', aka:[] }, { name:'Travel Channel', cat:'ent', aka:[] },
  { name:'History', cat:'ent', aka:['history channel','the history channel'], cs:true }, { name:'A&E', cat:'ent', aka:['a and e','a & e'] }, { name:'Lifetime', cat:'ent', aka:['lifetime movies'], cs:true },
  { name:'Hallmark', cat:'ent', aka:['hallmark channel','hallmark movies'], cs:true }, { name:'Oxygen', cat:'ent', aka:[], cs:true }, { name:'Freeform', cat:'ent', aka:[] },
  { name:'BET', cat:'ent', aka:['b e t'], cs:true }, { name:'MTV', cat:'ent', aka:['m t v'] }, { name:'VH1', cat:'ent', aka:['vh 1'] }, { name:'TCM', cat:'ent', aka:['turner classic movies'] },
  { name:'Investigation Discovery', cat:'ent', aka:['id channel'] }, { name:'OWN', cat:'ent', aka:['oprah winfrey network'], cs:true }, { name:'Great American Family', cat:'ent', aka:[] },
  { name:'Court TV', cat:'ent', aka:[] }, { name:'Outdoor Channel', cat:'ent', aka:[] }, { name:'Smithsonian Channel', cat:'ent', aka:[] }, { name:'National Geographic', cat:'ent', aka:['nat geo'] },
  /* kids */
  { name:'Nickelodeon', cat:'kids', aka:['nick','nick jr','nick junior'], cs:true }, { name:'Cartoon Network', cat:'kids', aka:[] }, { name:'Disney Channel', cat:'kids', aka:['disney junior','disney xd'] },
  { name:'PBS Kids', cat:'kids', aka:[] }, { name:'Boomerang', cat:'kids', aka:[], cs:true }, { name:'Universal Kids', cat:'kids', aka:[] },
  /* premium */
  { name:'HBO', cat:'premium', aka:['h b o','hbo max channel'] }, { name:'Showtime', cat:'premium', aka:[] }, { name:'Starz', cat:'premium', aka:[] },
  { name:'Cinemax', cat:'premium', aka:[] }, { name:'MGM+', cat:'premium', aka:['mgm plus','epix'] },
];
