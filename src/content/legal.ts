import type { LegalDoc } from "@/components/marketing/legal-page";
import { SITE } from "@/lib/site";

const C = SITE.company;

export const termsDoc: LegalDoc = {
  kicker: "Terms of service",
  title: "The rules for using relay",
  summary:
    "Plain-English terms for linking your WhatsApp, using the inbox and letting the AI agent draft or send replies on your behalf. Read the parts about AI content and WhatsApp linking carefully — they matter most.",
  updated: SITE.updated.terms,
  sections: [
    {
      id: "agreement",
      title: "Who these terms are between",
      blocks: [
        {
          t: "p",
          text: `These Terms of Service (the “Terms”) are an agreement between you and **${C.legalName}**, ${C.address} (“relay”, “we”, “us” or “our”). They cover your use of the relay website, the web inbox, the AI agent, the WhatsApp link service and anything else we provide (together, “the Service”).`,
        },
        {
          t: "p",
          text: "By creating an account, signing in with Google, linking a WhatsApp number or otherwise using the Service, you confirm that you have read these Terms and agree to them. If you are agreeing for a company or organisation, you confirm that you are allowed to do so on its behalf. If you do not agree, please do not use the Service.",
        },
        {
          t: "p",
          text: "Our **Privacy Policy** explains how we handle personal data and forms part of these Terms.",
        },
      ],
    },
    {
      id: "service",
      title: "What relay is",
      blocks: [
        {
          t: "p",
          text: "relay keeps your existing WhatsApp account linked to a secure online service and gives you a web inbox for reading and replying to those conversations. An AI agent can also draft replies, suggest messages, summarise a chat, spot mood and urgency, and — if you let it — send replies on its own.",
        },
        {
          t: "p",
          text: "You choose how much the AI does. There are three modes:",
        },
        {
          t: "list",
          items: [
            "**Copilot.** The AI suggests replies and you decide what to send. Nothing goes out without you.",
            "**Hybrid.** The AI handles routine questions and hands sensitive or complicated conversations back to you. This is the default.",
            "**Autonomous.** The AI answers and sends on its own within the limits and permissions you set.",
          ],
        },
        {
          t: "p",
          text: "relay is a tool for managing conversations with the people who message you. It does not replace WhatsApp, and we are not a party to any deal, order, payment or agreement you make with a customer through WhatsApp.",
        },
      ],
    },
    {
      id: "eligibility",
      title: "Who can use relay",
      blocks: [
        {
          t: "p",
          text: "You must be at least 18 years old, or the age of majority in your country if that is higher, to hold a relay account. Accounts may only be used by the person or business that owns them.",
        },
        {
          t: "p",
          text: "You must give accurate information when you sign up and when you fill in your business profile, and keep it up to date. Your business profile is the main source of what the AI is allowed to say about prices, stock, hours, delivery and policies, so stale details become wrong answers to your customers.",
        },
        {
          t: "p",
          text: "You are responsible for keeping your login details private and for everything that happens under your account. Tell us straight away if you think someone else has access. Team members you add for escalation and assignment are people your account can contact or assign chats to; they do not get their own relay login unless you give them one.",
        },
      ],
    },
    {
      id: "linking",
      title: "Linking your WhatsApp account",
      blocks: [
        {
          t: "p",
          text: "relay connects to WhatsApp the same way WhatsApp Web and desktop apps do: by linking as a companion device, normally by scanning a QR code from your phone. WhatsApp generates the login credentials. relay stores them encrypted on the link service and uses them only to read and send the messages that belong to your account.",
        },
        {
          t: "p",
          text: "When you link a number you confirm that you own it, or that you have clear authority from the owner to read and send messages through it. Do not link a number that belongs to someone else without their permission.",
        },
        {
          t: "sub",
          title: "What you should know about linking",
          text: "Linking depends on WhatsApp and on our link service. Your phone keeps working as normal, and WhatsApp may sign relay out — for example after a long time offline, a WhatsApp update or a change on the account — after which you may need to scan a new QR code. Older conversations that WhatsApp syncs at link time may also be imported into your inbox, so you can read them in relay.",
        },
        {
          t: "note",
          text: "relay is not affiliated with WhatsApp LLC or Meta Platforms, and is not an official WhatsApp Business API product. Linking is done using WhatsApp’s standard linked-device technology. You are responsible for following WhatsApp’s own terms of service, which we do not control and which may change.",
        },
      ],
    },
    {
      id: "acceptable-use",
      title: "Acceptable use",
      blocks: [
        {
          t: "p",
          text: "relay is built for normal, person-to-person and business conversations. You agree not to use it for anything of the following:",
        },
        {
          t: "list",
          items: [
            "Sending unsolicited bulk messages, mass marketing, or messages to people who have asked you to stop contacting them.",
            "Harassment, threats, discrimination, hate speech, fraud, scams or anything illegal under the laws that apply to you.",
            "Pretending to be a person or organisation you are not, including using the AI agent to deceive someone about whether they are talking to a human.",
            "Uploading malware, exploiting the Service, probing its security, scraping other people’s data or trying to get around sending limits or access controls.",
            "Copying, reselling, reverse-engineering or building a competing service from the Service.",
            "Collecting or sharing highly sensitive personal information (for example full payment card numbers, bank passwords or another person’s health records) through the inbox where it is not necessary.",
          ],
        },
        {
          t: "p",
          text: "We may limit sending speed (for example to 20 messages a minute per linked number), refuse to send messages, or suspend an account if we reasonably believe it is being used for abuse or that it puts other users or our systems at risk.",
        },
      ],
    },
    {
      id: "ai-content",
      title: "AI-generated content",
      blocks: [
        {
          t: "p",
          text: "The AI agent writes messages. Those messages can be wrong. Models can misread a question, combine facts from your profile incorrectly, or be persuasive about something they cannot know — such as whether a courier will arrive tomorrow. Treat every AI draft as a draft, especially in Copilot and Hybrid mode where you see it before it is sent.",
        },
        {
          t: "p",
          text: "When a message is sent in Autonomous mode, or after you approve it, it is sent from your WhatsApp account and in your name. **You are responsible for it.** That includes prices you quoted, promises about delivery, order confirmations, refunds and anything a customer relied on.",
        },
        {
          t: "p",
          text: "You control how far the AI can go. Each action — answering questions, checking stock, generating quotes, creating orders, confirming payments, issuing refunds and promising delivery — can be set to allowed, verified information only, verify first, human approval or blocked. Permissions can be overridden for a single chat. Even with the most open settings, the AI is only as reliable as the business information and instructions you give it.",
        },
        {
          t: "p",
          text: "AI replies are not legal, financial, medical or other professional advice, and relay does not check that replies comply with the rules of your trade, including regulated industries such as healthcare, lending or insurance.",
        },
      ],
    },
    {
      id: "customer-data",
      title: "Your customers and their conversations",
      blocks: [
        {
          t: "p",
          text: "You decide what to tell your customers, what information to collect from them, and why. In data-protection terms you are generally the controller of the information you process about your customers through WhatsApp and relay, and we process it on your instructions as described in our Privacy Policy.",
        },
        {
          t: "p",
          text: "It is your job to make sure you have a lawful reason to collect and use that information, to give any notice your customers are entitled to (including that an AI assistant may reply), and to deal with their requests to see, correct or delete it.",
        },
        {
          t: "p",
          text: "You grant us a limited licence to store, process and transmit messages, contact details, media and business information only as needed to provide the Service to you.",
        },
      ],
    },
    {
      id: "fees",
      title: "Fees",
      blocks: [
        {
          t: "p",
          text: "The Service is currently offered without a charge for the features shown on the website. If we introduce a paid plan, we will show the price and billing terms clearly before anything is charged, and nothing will be charged without your agreement. Any paid-plan terms will be added to these Terms when they are introduced.",
        },
      ],
    },
    {
      id: "third-parties",
      title: "Services we rely on",
      blocks: [
        {
          t: "p",
          text: "relay is built on other providers: WhatsApp for the connection to your number, Supabase for authentication and the database, a cloud host for the link service, Google for optional Google sign-in and an AI provider for generating replies. Their availability, terms and practices are outside our control. If one of them changes or has an outage, part of the Service may stop working, and we may need to change or remove features.",
        },
      ],
    },
    {
      id: "availability",
      title: "Changes and availability",
      blocks: [
        {
          t: "p",
          text: "We are a small team and the Service is young. We try to keep it running, but we do not promise that it will be uninterrupted, error-free, or that a message will always arrive. WhatsApp itself, your internet connection and the state of your phone can all affect delivery.",
        },
        {
          t: "p",
          text: "We may change, improve, suspend or retire features at any time. Where a change materially reduces what you paid for or what you rely on, we will give reasonable notice where we can — for example by email or a notice in the inbox.",
        },
      ],
    },
    {
      id: "suspension",
      title: "Suspension and ending your account",
      blocks: [
        {
          t: "p",
          text: "You can stop using relay whenever you like. Use **Disconnect** in Settings to unlink a number, which deletes the saved WhatsApp login from the link service. You can also delete your account by contacting us.",
        },
        {
          t: "p",
          text: "We may suspend or close an account if you break these Terms, if we are required to by law, or if continuing would harm other users or our systems. Where we can, we will tell you why and give you a chance to fix the problem first.",
        },
        {
          t: "p",
          text: "When an account ends, your access to the inbox stops and your data is handled as described in our Privacy Policy. Download anything you want to keep before you leave — we do not promise to keep copies for you after an account is closed.",
        },
      ],
    },
    {
      id: "warranty",
      title: "Disclaimers",
      blocks: [
        {
          t: "p",
          text: "To the fullest extent the law allows, the Service is provided “as is” and “as available”. We make no promises that it will meet your requirements, that AI replies will be accurate or suitable, that WhatsApp will keep your link working, or that the Service is free from errors or harmful components. Nothing in these Terms excludes any right you have that cannot legally be excluded, including rights under consumer law.",
        },
      ],
    },
    {
      id: "liability",
      title: "Limitation of liability",
      blocks: [
        {
          t: "p",
          text: "To the fullest extent permitted by law, relay and its team will not be liable for any indirect, incidental, special, consequential or punitive loss, or for loss of profit, revenue, goodwill, customers or data, however caused and whether or not we were told it might happen. This includes losses from AI-generated messages that you sent or approved, from a message that failed to arrive, and from a WhatsApp account being limited or signed out.",
        },
        {
          t: "p",
          text: "Our total liability for all claims relating to the Service in any 12-month period is limited to the greater of (a) the amount you paid us in that period, or (b) USD 100. Nothing in these Terms limits liability that cannot be limited by law, such as liability for death or personal injury caused by negligence, or for fraud.",
        },
      ],
    },
    {
      id: "indemnity",
      title: "Your responsibility to us",
      blocks: [
        {
          t: "p",
          text: "You agree to cover us for reasonable costs, damages and legal fees resulting from a claim by a third party (including a customer or WhatsApp) that arises from your content, your use of the Service in breach of these Terms, or messages sent through your linked account — except to the extent the claim was caused by our own negligence or wilful misconduct.",
        },
      ],
    },
    {
      id: "changes",
      title: "Changes to these Terms",
      blocks: [
        {
          t: "p",
          text: "We may update these Terms as the Service changes. The date at the top of the page shows the latest version. For material changes we will tell you in advance — by email, by an in-app notice or both — and the new version takes effect when we say it does. If you do not agree with the change, stop using the Service. Continuing to use it after a change means you accept the updated Terms.",
        },
      ],
    },
    {
      id: "law",
      title: "Governing law and disputes",
      blocks: [
        {
          t: "p",
          text: `These Terms are governed by ${C.governingLaw}, and the courts of ${C.jurisdiction} have exclusive jurisdiction over any dispute arising from them, without affecting your rights under mandatory consumer law in your own country.`,
        },
        {
          t: "p",
          text: "Before starting any formal claim, please write to us and give us 30 days to try to sort it out. Most problems are a misunderstanding about linking or AI replies, and a quick conversation usually settles them.",
        },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      blocks: [
        {
          t: "p",
          text: `Questions about these Terms: **${SITE.legalEmail}**. Registered office: ${C.address}.`,
        },
      ],
    },
  ],
};

export const privacyDoc: LegalDoc = {
  kicker: "Privacy policy",
  title: "What we collect, why, and what we don't do",
  summary:
    "This policy explains how relay handles your account details, your WhatsApp conversations, your business information and the data the AI agent sees. We wrote it to be read, not to be hidden behind lawyers.",
  updated: SITE.updated.privacy,
  sections: [
    {
      id: "summary",
      title: "The short version",
      blocks: [
        {
          t: "note",
          title: "In a few lines",
          text: "We collect what you need to run an inbox: your email, your WhatsApp messages and contacts, the business details you type in, and the settings for the AI agent. We use them to link WhatsApp, show your chats, generate replies and keep your account secure. We do not sell your data, do not use your conversations to train our own models, and never send your WhatsApp login to your browser.",
        },
      ],
    },
    {
      id: "who",
      title: "Who is responsible",
      blocks: [
        {
          t: "p",
          text: `The data controller for your relay account and for the Service is **${C.legalName}**, ${C.address}. You can reach us at ${SITE.legalEmail}.`,
        },
        {
          t: "p",
          text: "There are two kinds of personal data in relay. **Account data** is about you: your email, login and settings. **Conversation data** is about the people who message your WhatsApp number. For conversation data, you decide what is collected and how it is used, and relay processes it on your behalf, following your instructions and this policy. We act as processor for that data and as controller for account data.",
        },
      ],
    },
    {
      id: "collect",
      title: "What we collect",
      blocks: [
        {
          t: "table",
          head: ["Category", "Examples", "Where it comes from"],
          rows: [
            [
              "**Account details**",
              "Name, email address, hashed password, Google sign-in identifier, profile picture if you sign in with Google",
              "You, or Google when you choose Google sign-in",
            ],
            [
              "**WhatsApp connection**",
              "Linked phone number, display name, last connected time, connection state",
              "WhatsApp when you scan the link code",
            ],
            [
              "**Conversations**",
              "Messages sent and received, timestamps, delivery and read status, contact names and profile pictures, phone numbers, unread counts",
              "WhatsApp, synced when you link and kept up to date afterwards",
            ],
            [
              "**Media**",
              "Photos, voice notes and documents that pass through your chats, up to our size limits. Larger items are stored as a message with a label instead of a preview.",
              "WhatsApp and you",
            ],
            [
              "**Business profile**",
              "Business name, category, description, contacts, locations, opening hours, products, services, prices, stock, FAQs and policies, and any website text you import",
              "You",
            ],
            [
              "**AI agent settings**",
              "Mode, personality and tone, greeting, working hours, escalation rules, assignment list, follow-up settings, permissions",
              "You",
            ],
            [
              "**AI activity**",
              "Drafts, decisions (sent, suggested, awaiting approval, escalated, dismissed), short summaries, sentiment, assignment",
              "Generated by relay while working on your chats",
            ],
            [
              "**Technical data**",
              "IP address, browser and device type, error logs, security events",
              "Your browser and our servers",
            ],
          ],
        },
        {
          t: "p",
          text: "We do not ask for payment details, and we do not knowingly collect data about children or people who are not using the Service. Please do not type special-category data into the business profile or inbox that you do not need for your business.",
        },
      ],
    },
    {
      id: "whatsapp-data",
      title: "Your WhatsApp data",
      blocks: [
        {
          t: "p",
          text: "When you link WhatsApp, WhatsApp syncs recent conversations and contacts to the link service, exactly as it does for WhatsApp Web. We save the messages, contact details and media in your own Supabase database so the inbox can show them, and so the AI can read them when it is drafting or replying.",
        },
        {
          t: "p",
          text: "Access to those rows is restricted to your account by database security rules. Only you, and anyone you give your login to, can read your conversations in relay. The WhatsApp login itself is a different matter: it lives only on our link service, encrypted per account, and is never stored in the database, sent to your browser or written to logs.",
        },
        {
          t: "p",
          text: "If you disconnect a number, the saved login is deleted and relay can no longer read new messages. Copies of past messages in your database remain until you delete them or close your account.",
        },
      ],
    },
    {
      id: "use",
      title: "How we use information",
      blocks: [
        {
          t: "list",
          items: [
            "**To run the Service:** link WhatsApp, show and send messages, sync media, show delivery and read status.",
            "**To power the AI agent:** give it the context it needs to draft or send replies, follow your permissions and escalate when it should.",
            "**To keep things safe:** authenticate you, protect your account, detect abuse, apply sending limits and investigate incidents.",
            "**To support you:** answer questions, fix bugs, and respond to legal requests that we are required to honour.",
            "**To improve the product:** using aggregated, de-identified information such as error rates and feature usage — never by publishing your conversations or sharing them with advertisers.",
          ],
        },
        {
          t: "p",
          text: "We do not sell personal data. We do not run advertising or tracking pixels for third parties, and we do not use your conversations for marketing.",
        },
      ],
    },
    {
      id: "ai",
      title: "How the AI agent sees your data",
      blocks: [
        {
          t: "p",
          text: "When the AI is about to draft a reply, relay sends the relevant conversation (the latest messages, and the contact’s name and number), the business profile details needed for the question and your AI settings to our AI provider, through our Supabase Edge Function. The provider’s model returns a draft. relay then applies your permissions and decides whether to send it, suggest it, ask you to approve it or escalate it.",
        },
        {
          t: "p",
          text: "Only the content needed for the reply is sent. Your WhatsApp login, your password, your Google details and unrelated chats are not sent. We do not use your conversations to train our own models. Our AI provider processes the prompts under its own terms, which may include limited retention for abuse monitoring and legal compliance; we choose providers that offer data-processing terms and do not allow them to train on submitted content by default. If you need specific contractual terms for a regulated use, write to us before relying on the agent.",
        },
        {
          t: "p",
          text: "The AI is a tool, not a person. Messages it sends are sent from your WhatsApp account, and you can see them, edit your instructions and switch a chat to human handling at any time.",
        },
      ],
    },
    {
      id: "legal-basis",
      title: "Legal bases",
      blocks: [
        {
          t: "p",
          text: "Where the Kenya Data Protection Act, 2019 applies, we rely on: **performance of a contract** (running the Service for you), **legitimate interests** (security, abuse prevention, product improvement, keeping our business running, balanced against your rights), **consent** (where we ask for it, for example for optional communications) and **legal obligation** (keeping records and responding to authorities). Where the GDPR applies to you, we use the equivalent bases: contract, legitimate interests, consent and legal obligation.",
        },
        {
          t: "p",
          text: "For conversation data, the legal basis is decided by you as the controller, and we process on your documented instructions.",
        },
      ],
    },
    {
      id: "sharing",
      title: "Who we share data with",
      blocks: [
        {
          t: "p",
          text: "We share personal data only with service providers that help us run relay, and only what they need. These are the main ones:",
        },
        {
          t: "table",
          head: ["Provider", "What it does", "What it can see"],
          rows: [
            [
              "Supabase",
              "Login, database, file storage, Edge Functions",
              "Account data, conversations, media, AI prompts in transit",
            ],
            [
              "Cloud host for the link service",
              "Keeps your WhatsApp link running 24/7",
              "Your WhatsApp connection and message traffic, not the database",
            ],
            [
              "AI provider (via OpenRouter)",
              "Generates reply drafts",
              "The prompt sent for each draft: relevant messages and business details",
            ],
            ["Google", "Optional Google sign-in", "Your Google account identity, if you use it"],
            [
              "Email provider",
              "Password resets and service emails",
              "Your email address and message contents",
            ],
            [
              "WhatsApp",
              "The underlying messaging platform",
              "Everything, as the operator of WhatsApp itself",
            ],
          ],
        },
        {
          t: "p",
          text: "We may also share data when the law requires it (for example a valid court order or a request from a regulator), when we believe it is necessary to protect someone’s safety or prevent fraud, or as part of a merger or sale of the business, where the buyer inherits these obligations. We will not sell your data as a product.",
        },
      ],
    },
    {
      id: "transfers",
      title: "Where your data is stored",
      blocks: [
        {
          t: "p",
          text: "relay uses cloud providers that may store and process data in data centres outside your country, including in the European Union, the United States and other regions where our providers operate. When we transfer personal data across borders we rely on appropriate safeguards such as standard contractual clauses, and we choose regions and providers that offer a reasonable level of protection.",
        },
      ],
    },
    {
      id: "security",
      title: "How we protect it",
      blocks: [
        {
          t: "p",
          text: "In short: WhatsApp logins are encrypted with AES-256-GCM using a key derived for each account and stay on the link service; every request between the app and the link service is signed and carries a one-hour ticket for the signed-in user; database access rules limit each account to its own rows; and traffic is encrypted in transit. The Security page has the full picture.",
        },
        {
          t: "p",
          text: "No system is perfect. If we become aware of a breach that affects your personal data, we will notify you and the relevant authorities without undue delay, as the law requires, and tell you what happened and what you should do.",
        },
      ],
    },
    {
      id: "retention",
      title: "How long we keep it",
      blocks: [
        {
          t: "list",
          items: [
            "**Account data:** while your account is open, and for up to 30 days after it is closed so we can finish deletion and handle disputes.",
            "**Conversations and media:** until you delete them, close your account or disconnect the number and ask us to remove them.",
            "**WhatsApp login:** only while a number is linked. Disconnecting deletes it.",
            "**AI activity records:** as long as the related conversation, so you can audit what the agent decided.",
            "**Backups and logs:** up to 30 days, then overwritten. Logs do not contain WhatsApp login credentials.",
          ],
        },
        {
          t: "p",
          text: "We may keep some records longer where the law requires it, for example for tax, fraud prevention or to defend a legal claim.",
        },
      ],
    },
    {
      id: "rights",
      title: "Your rights",
      blocks: [
        {
          t: "p",
          text: "Depending on where you live, you may have the right to: know whether we hold data about you and get a copy; correct it; delete it; get a portable copy; restrict or object to certain uses, including direct marketing; withdraw consent where we rely on it; and complain to a data-protection authority.",
        },
        {
          t: "p",
          text: "In Kenya, the supervisory authority is the **Office of the Data Protection Commissioner** (odpc.go.ke). If you are in the EU or UK, you can contact your local data-protection authority. We ask that you raise it with us first at the address below, so we have a fair chance to put it right.",
        },
        {
          t: "p",
          text: "To make a request, email us from the address on your account and tell us what you want. We will verify that it is you, and reply within the time the law allows (normally 30 days). Some data can’t be deleted straight away because we need it for security or the law.",
        },
      ],
    },
    {
      id: "cookies",
      title: "Cookies and local storage",
      blocks: [
        {
          t: "p",
          text: "relay uses the browser’s local storage to keep you signed in, to remember which chat you were reading and to hold your session. It does not use advertising cookies, third-party tracking scripts or fingerprinting. If we add analytics, we will use a privacy-friendly option and tell you about it on this page. You can clear local storage at any time, which signs you out.",
        },
      ],
    },
    {
      id: "children",
      title: "Children",
      blocks: [
        {
          t: "p",
          text: "relay is not for anyone under 18. If you learn that a child has given us personal data, contact us and we will delete it. Conversations with customers who may be minors should be handled carefully, especially for regulated services.",
        },
      ],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      blocks: [
        {
          t: "p",
          text: "When we change how we handle personal data, we update this page and change the date at the top. For significant changes we will tell you by email or a notice in the app before they take effect. If a change is about how we use data, we will ask for your consent where the law requires it.",
        },
      ],
    },
    {
      id: "contact",
      title: "Contact us",
      blocks: [
        {
          t: "p",
          text: `Privacy questions, data requests and complaints: **${SITE.legalEmail}**. Controller: ${C.legalName}, ${C.address}.`,
        },
      ],
    },
  ],
};
