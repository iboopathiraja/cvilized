/* CVilized — job description keyword matcher.
   Finds the skills, tools and qualifications a job post asks for, and checks which of them the
   résumé mentions. Company blurb, pay, perks and equal-opportunity text are ignored, so nobody is
   told to add "competitive salary" or "gender" to their skills. Runs offline; no AI. */
(function () {
  'use strict';
  const { STOPWORDS, allText } = window.RF;

  /* "Shown name|other spelling|…" — several fields of work, not only software */
  const LEXICON = `JavaScript|js|ecmascript;TypeScript|ts;Python;Java;C++;C#|c sharp;.NET|dotnet|asp.net;Golang;Rust;Ruby;Ruby on Rails|rails;PHP;Laravel;Swift;SwiftUI;Kotlin;Scala;Perl;MATLAB;Bash|shell scripting;PowerShell;HTML|html5;CSS|css3;Sass|scss;Tailwind CSS|tailwind;React|react.js|reactjs;React Native;Next.js|nextjs;Angular|angularjs;Vue.js|vue|vuejs;Svelte;Node.js|node|nodejs;Express.js;Django;Flask;FastAPI;Spring Boot|spring;Flutter;Electron;GraphQL;REST APIs|rest api|restful|restful apis;gRPC;Microservices|microservice;Webpack;Three.js;WebSockets;
SQL;PostgreSQL|postgres;MySQL;MongoDB|mongo;Redis;SQLite;Oracle;SQL Server|mssql;DynamoDB;Cassandra;Elasticsearch;Snowflake;BigQuery;Redshift;Databricks;Apache Spark|spark|pyspark;Hadoop;Kafka|apache kafka;Airflow;dbt;ETL|elt;Data warehousing|data warehouse;Data modeling|data modelling;Data pipelines|data pipeline;
AWS|amazon web services;Azure|microsoft azure;Google Cloud|gcp|google cloud platform;Docker;Kubernetes|k8s;Terraform;Ansible;Jenkins;GitHub Actions;GitLab;Git;Linux|unix;CI/CD|continuous integration|continuous delivery;DevOps;Serverless|aws lambda;Prometheus;Grafana;Datadog;Observability;Networking;Cybersecurity|information security|infosec;Penetration testing;SIEM;IAM;Active Directory;SOC 2;ISO 27001;
Machine learning|ml;Deep learning;NLP|natural language processing;Computer vision;LLMs|llm|large language models;Generative AI|genai;PyTorch;TensorFlow;scikit-learn|sklearn;Pandas;NumPy;Statistics|statistical analysis;A/B testing|ab testing|experimentation;Forecasting;Data analysis|data analytics;Data visualization|data visualisation;Tableau;Power BI|powerbi;Looker;Excel|microsoft excel;Google Sheets;VBA;SPSS;SAS;Stata;
Unit testing|unit tests;Test automation|automated testing;Selenium;Cypress;Playwright;Jest;QA|quality assurance;System design;Object-oriented programming|oop;Design patterns;Agile;Scrum;Kanban;Jira;Confluence;SDLC;
Figma;Sketch;Adobe XD;Photoshop|adobe photoshop;Illustrator|adobe illustrator;InDesign;After Effects;Premiere Pro;Blender;AutoCAD;SolidWorks;Revit;CAD;UX design|ux;UI design|ui;User research|ux research;Usability testing;Wireframing|wireframes;Prototyping|prototypes;Design systems|design system;Accessibility|wcag|a11y;Typography;Branding|brand identity;Information architecture;Video editing;Photography;Copywriting;
Project management;Program management|programme management;Product management;Product strategy;Roadmapping|product roadmap|roadmaps;Stakeholder management;Change management;Risk management;Vendor management;Budget management|budgeting;Resource planning;Process improvement|continuous improvement;Lean;Six Sigma;PMP;PRINCE2;OKRs;KPIs;Strategic planning;Business analysis;Requirements gathering;Market research;Competitive analysis;Business development;Operations management;Cross-functional collaboration|cross-functional;Mentoring|mentorship;Coaching;Team leadership|people management;Public speaking|presentations;Negotiation;Technical writing;Documentation;
SEO|search engine optimization;SEM;PPC;Google Analytics|ga4;Google Ads;Meta Ads|facebook ads;Content marketing;Content strategy;Email marketing;Social media|social media marketing|social media management;Marketing automation;Performance marketing;Growth marketing;Lead generation;Demand generation;Mailchimp;HubSpot;Marketo;WordPress;Shopify;E-commerce|ecommerce;Conversion rate optimization|cro;Copy editing;Public relations;Event planning|event management;
Salesforce;CRM;Account management;Sales strategy;Cold calling;Outbound sales|outbound;B2B;B2C;SaaS;Pipeline management;Upselling;Customer success;Customer service|customer support;Zendesk;Intercom;Retail;Merchandising;Point of sale|pos;Cash handling;Hospitality;Food safety;Inventory management|inventory;
Accounting;Bookkeeping;Financial analysis;Financial modeling|financial modelling;Financial reporting;Budget analysis;Auditing|audit;Tax preparation|taxation;GAAP;IFRS;Accounts payable;Accounts receivable;Payroll;QuickBooks;Xero;Tally;GST;SAP;NetSuite;Reconciliation;Treasury;Valuation;Mergers and acquisitions|m&a;Investment banking;Compliance|regulatory compliance;AML;KYC;CPA;CFA;Underwriting;Claims processing;
Recruiting|recruitment|talent acquisition;Onboarding;Employee relations;Performance management;Compensation and benefits;HRIS;Workday;Training and development|learning and development;Workforce planning;Labor law|labour law|employment law;
Patient care;Medication administration;Vital signs;Electronic health records|ehr|emr|electronic medical records;Epic;Cerner;HIPAA;CPR;BLS;ACLS;Triage;Infection control;Case management;Care planning;Phlebotomy;Medical billing;Medical coding|icd-10;Clinical trials|clinical research;GCP compliance;Pharmacology;Wound care;Registered nurse|rn;
Lesson planning;Curriculum development|curriculum design;Classroom management;Student assessment;Special education;Differentiated instruction;E-learning|elearning;Instructional design;Tutoring;Early childhood education;Safeguarding;
Supply chain|supply chain management;Logistics;Procurement|purchasing;Warehouse management|warehousing;Forklift;Demand planning;Manufacturing;Quality control;Preventive maintenance;Electrical systems;PLC;HVAC;Welding;Blueprint reading;OSHA;Health and safety;Construction management;Site supervision;Quantity surveying;Civil engineering;Mechanical design;GIS;
Legal research;Contract negotiation|contract drafting;Litigation;Intellectual property;Due diligence;Data privacy;GDPR;Data entry;Scheduling|calendar management;Travel coordination;Office administration|administrative support;Microsoft Office|ms office|microsoft 365|office 365;PowerPoint;Google Workspace;SharePoint;Transcription;Translation;Interpreting`
    .split(';').map((x) => x.trim()).filter(Boolean).map((x) => x.split('|'));

  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /* whole terms only: "Java" must not match "JavaScript", nor ".NET" match "internet" */
  const finder = (names, flags) => new RegExp(`(?<![\\p{L}\\p{N}+#.])(?:${names.map((n) => reEsc(n).replace(/[ -]/g, '[\\s-]+')).join('|')})(?:'s|s)?(?![\\p{L}\\p{N}+#]|\\.\\p{L})`, flags || 'giu');
  const LEX = LEXICON.map((names) => ({ name: names[0], re: finder(names), keys: names.map((n) => n.toLowerCase()) }));
  const KNOWN = new Map(LEX.flatMap((l) => l.keys.map((k) => [k, l])));
  /* one-letter and everyday-word languages only count inside a list of skills */
  const LISTED = [['Go', 'Go'], ['R', 'R']].map(([name, w]) => ({ name, re: new RegExp(`(?:[,/(•:]\\s*|\\b(?:in|with|and|or|using)\\s+)${w}(?=\\s*(?:[,/).;]|$|and\\b|or\\b))`, 'gm') }));

  const BOILERPLATE = /equal[\s-]+(?:opportunity|employment)|discriminat|regardless of|sexual orientation|gender identity|veteran status|protected (?:class|characteristic|status)|reasonable accommodation|\b401\s*\(?k|(?:health|medical|dental|vision|life) (?:insurance|coverage|plan)|paid (?:time off|holiday|vacation|leave)|parental leave|\bwe(?:'re| are)? offer|benefits (?:include|package)|(?:competitive|base|annual|starting) (?:salary|pay|compensation)|salary range|\bper (?:hour|annum)\b|stock options|\bequity\b.{0,20}\bbonus|cover letter|background check|cookie|privacy (?:policy|notice)/i;
  const REQUIRES = /require|must|need|qualif|experience|proficien|knowledge|skill|expert|familiar|certif|degree|ability|years/i;
  const NOT_SKILLS = new Set('us usa uk eu uae ny nyc sf la ca tx eeo eoe pto ceo cto cfo coo cmo vp svp hr llc inc ltd plc am pm est pst cst mst gmt ist usd eur gbp inr faq asap tbd na dei ada lgbtq lgbtqia jd id we you our the and for are who what why how not all new job role team join apply about note must nice plus full time remote hybrid onsite covid ok dob wfh eg ie etc bs ba ms ma phd bsc msc mba'.split(' '));
  const VAGUE = /^(?:.*\b(?:experience|skills?|ability|environment|teams?|solutions?|years?|knowledge|attitude|communication|company|companies|products?|people|customers?|clients?|related|similar|equivalent|field|tools?|technolog\w+|languages?|frameworks?|platforms?|systems?|practices|principles|concepts|best|other|others|others?|minimum|least|working|written|verbal|using|new)\b.*)$/i;

  function extractKeywords(jd, max) {
    const found = new Map();
    const add = (name, n, re) => {
      const lex = KNOWN.get(name.toLowerCase()); if (lex) { name = lex.name; re = lex.re; }
      const key = name.toLowerCase(), cur = found.get(key);
      if (cur) cur.c += n; else found.set(key, { k: name, c: n, re: re || finder([name]) });
    };
    const lines = String(jd || '').replace(/[‘’]/g, "'").replace(/\r/g, '').split(/\n+|(?<=[.!?;])\s+(?=\p{Lu})/u).map((l) => l.trim()).filter((l) => l && !BOILERPLATE.test(l));
    const pairs = new Map();
    for (const line of lines) {
      const bonus = REQUIRES.test(line) ? 1 : 0;
      let left = line;
      for (const l of LEX) { const m = line.match(l.re); if (m) { add(l.name, m.length + bonus, l.re); left = left.replace(l.re, ' ; '); } }
      for (const l of LISTED) { const m = line.match(l.re); if (m) add(l.name, m.length + bonus, l.re); }
      // acronyms and product-style names the list does not know: "ServiceNow", "FHIR"
      const letters = left.replace(/[^A-Za-z]/g, '');
      if (letters && letters.replace(/[^A-Z]/g, '').length < letters.length * 0.6) {
        for (const t of left.match(/(?<![\p{L}\p{N}])(?:[A-Z][A-Z0-9]{1,5}|[A-Z][a-z]+(?:[A-Z][a-z0-9]*)+)(?![\p{L}\p{N}])/gu) || []) if (!NOT_SKILLS.has(t.toLowerCase())) { add(t, 1 + bonus); left = left.replace(t, ' ; '); }
      }
      // "experience with X, Y and Z"
      const cue = left.match(/\b(?:experience (?:with|in)|knowledge of|proficien\w+ (?:in|with)|familiar\w* with|expertise in|background in|certified in|trained in|such as)\s+(.{3,160})/i);
      if (cue) for (const raw of cue[1].split(/[.;:()]/)[0].split(/,|\/|\band\b|\bor\b/)) {
        const t = raw.trim().replace(/^(?:a|an|the|our|modern|strong|advanced|basic|in|with|of)\s+/i, '');
        const w = t.split(/\s+/);
        if (t.length > 3 && t.length < 32 && w.length <= 3 && w.every((x) => /^[\p{L}][\p{L}\p{N}.+#-]*$/u.test(x) && !STOPWORDS.has(x.toLowerCase())) && !VAGUE.test(t)) add(t, 1 + bonus);
      }
      const toks = left.toLowerCase().match(/[\p{L}][\p{L}-]+|[^\p{L}\s]/gu) || [];
      toks.forEach((t, i) => { const n = toks[i + 1]; if (n && t.length > 3 && n.length > 3 && !STOPWORDS.has(t) && !STOPWORDS.has(n)) { const k = t + ' ' + n; if (!VAGUE.test(k)) pairs.set(k, (pairs.get(k) || 0) + 1); } });
    }
    for (const [k, c] of pairs) if (c >= 2) add(k, c);
    return [...found.values()].sort((a, b) => b.c - a.c).slice(0, max || 30);
  }

  function matchJob(r, jd) {
    const text = allText(r), hits = [], misses = [];
    let got = 0, tot = 0;
    for (const x of extractKeywords(jd, 30)) {
      const w = Math.min(4, x.c); tot += w;
      x.re.lastIndex = 0;
      if (x.re.test(text)) { hits.push(x); got += w; } else misses.push(x);
      x.re.lastIndex = 0;
    }
    return { pct: tot ? Math.round((got / tot) * 100) : 0, hits, misses, total: hits.length + misses.length };
  }

  window.RF = Object.assign(window.RF, { matchJob, extractKeywords });
})();
