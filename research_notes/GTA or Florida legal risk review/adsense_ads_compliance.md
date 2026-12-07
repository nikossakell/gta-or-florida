# AdSense monetization and ad-related legal/compliance requirements for "GTA or Florida?"

Research date: 7 December 2026. Google help pages fetched in this session show no "last updated" date (footer only "(c)2026 Google"); Publisher Policies / Restrictions pages state they are "being migrated to the new Publisher Policies Help Center", so URLs may change. Nothing here is legal or tax advice. Items marked **[PRO]** need a lawyer or accountant (logistis).

Source-quality legend: [primary] = official Google / regulator / legislation page fetched this session; [secondary] = blog/forum/vendor summary; [statute, not re-fetched] = well-known legislative text cited to the official URL but EUR-Lex returned an empty page during this session, so wording should be checked against the Official Journal.

---

## 1. AdSense eligibility and site requirements (pages.dev subdomain, ads.txt, content, age, payee)

### Takeaway
A `*.pages.dev` site appears to be technically addable to AdSense: Google now only accepts domains, PSL-listed platform subdomains, or host-partner sites, and `pages.dev` is on the Public Suffix List (Cloudflare private section). Eligibility hinges more on "high-quality, original" content and the "low value content" test, which is the most likely practical rejection reason for a small single-page quiz.

### Cited Findings
- Applicants must be 18+: "we can only accept applications from applicants who are at least 18 years of age"; under-18s need a parent/guardian to apply, and payments go to that adult. [primary] — [AdSense eligibility requirements](https://support.google.com/adsense/answer/9724)
- Content must be the publisher's own and policy-compliant: "Your content must be high-quality, original, and attract an audience." Publishers must be able to access the site's HTML source. Policy compliance is the publisher's responsibility and policies change. [primary] — [AdSense eligibility requirements](https://support.google.com/adsense/answer/9724)
- Sites that can be added in AdSense: "Domains (e.g., website.com, website.net)", "Subdomains on platforms that are already part of the public suffix list (e.g., site.appspot.com)", and "Sites that are managed by AdSense platform partners (e.g., site.blogspot.com)". Ordinary subdomains of an existing site can no longer be added separately; their blocking controls get promoted to the domain level. [primary] — [AdSense: changes to Sites page / subdomains](https://support.google.com/adsense/answer/12170421)
- `pages.dev` (and `workers.dev`, `r2.dev`) is listed in the Public Suffix List under "// Cloudflare, Inc. : https://www.cloudflare.com/ / Submitted by Cloudflare Team" (verified by downloading the list, lines ~12852-12862 on 7 Dec 2026). [primary] — [Public Suffix List (raw)](https://publicsuffix.org/list/public_suffix_list.dat); background on PSL use for cookie boundaries — [publicsuffix.org/learn](https://publicsuffix.org/learn/)
- Adding a site: enter the URL, then verify ownership via (a) the AdSense code snippet in `<head>`, (b) an ads.txt line uploaded to the root directory, or (c) a meta tag; then "Request review". Verification failures: ensure changes are published and reachable by the AdSense crawlers (Mediapartners-Google, Google-Display-Ads-Bot). Example ads.txt line: `google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`. [primary] — [AdSense: add a site / connect](https://support.google.com/adsense/answer/12169212)
- Google's official description of the "low value content" rejection: "Your site has content quality issues. We believe that there isn't enough original, rich content that would be of value to users." [primary, as quoted in search snippet] — [AdSense help: low value content](https://support.google.com/adsense/answer/10015918)
- Community/secondary views: "low value content" is frequently applied to new sites; length isn't the test but whether pages add something beyond other results. [secondary, opinion] — [toolpod.dev blog](https://toolpod.dev/blog/adsense-rejection-low-value-content); [AdSense community guide](https://support.google.com/adsense/community-guide/241032356/how-can-you-solve-the-low-value-content-adsense-disapproval-challenge?hl=en)
- Publisher Policies separately bar Google-served ads on screens "without publisher-content or with low-value content", screens under construction, and screens used for alerts/navigation. [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)

### Inferences
- Because `pages.dev` is a public suffix, `gta-or-florida.pages.dev` should be treated by AdSense as its own registrable site, and an `/ads.txt` served at `https://<name>.pages.dev/ads.txt` would be at that site's root. This is inference from the two primary sources; no Google page explicitly names pages.dev.
- A custom domain is not strictly required by the fetched policy, but is still advisable: it gives a stable ads.txt location, survives a project rename, and avoids any reviewer bias against free subdomains (anecdotal; not verified).
- A one-screen quiz where most screens are "guess/reveal" UI may be judged "low value" or as screens "without publisher-content". Mitigations (inference): per-headline answer pages with original write-ups/context and sourcing, an About/methodology page, archive pages, and no ads on loading/result-only/navigation screens.

### Gaps
- "One account per payee" rule: not shown in the fetched eligibility page text (truncated); not verified this session. Commonly stated in AdSense Terms/help, but no citation captured.
- No official Google statement specific to quiz/game sites or to Cloudflare Pages.
- Whether AdSense reviewers in practice approve `*.pages.dev` sites: only indirect evidence; no primary confirmation.

---

## 2. Content-policy risks specific to the site's theme

### Takeaway
No fetched Google publisher policy prohibits using a game trademark in a site name or making a "real vs. fictional headline" game; the main risks are (a) copyright (copied news text/images, GTA artwork/screenshots/music), (b) harassment of named real people in crime stories, and (c) "shocking content" restrictions that reduce ad demand on gruesome crime headlines. Mature-rated game gameplay is only restricted in narrow cases.

### Cited Findings
- **Intellectual property abuse (prohibited):** content that "infringes copyright", plus selling/promoting counterfeit goods. The Publisher Policies list contains no separate trademark-use prohibition for publishers. [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)
- **DMCA handling (ads side):** If Google receives a copyright complaint about an ad's destination, the ad may be disapproved; reinstatement generally requires a DMCA counter-notification; resubmitting without a valid counter-notice "may result in the termination of your account under our repeat infringement policy"; if the claimant sues, ads stay disapproved until a court rules for you. [primary, Google Ads policy page; applies to advertisers] — [Google Ads: legal/DMCA disapprovals](https://support.google.com/adspolicy/answer/6018015)
- AdSense site-level enforcement: when ad serving is disabled site-wide Google provides the violation and an example page, and publishers must fix all violations site-wide before requesting review. [primary via search snippet] — [AdSense: ad serving disabled](https://support.google.com/adsense/answer/107023); Google DMCA process — [Google Legal: DMCA](https://support.google.com/legal/answer/1120734?hl=en)
- Anecdotal reports of AdSense page-level violations from old DMCA complaints and of bogus DMCA filings deactivating ads. [secondary, dated 2010/2017] — [WebmasterWorld thread](https://www.webmasterworld.com/google_adsense/4854551.htm); [SE Roundtable](https://www.seroundtable.com/archives/022492.html)
- **Dangerous or derogatory content (prohibited):** content that "harasses, intimidates, or bullies an individual or group of individuals", hate incitement, threats. [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)
- **Sexually explicit (prohibited):** content that "includes graphic sexual text, image, audio, video, or games". [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)
- **Shocking content (restricted, not prohibited):** content that "contains gruesome, graphic, or disgusting accounts or imagery", "depicts acts of violence", or uses "obscene or profane language" (examples include crime scene/accident photos). [primary] — [Google Publisher Restrictions](https://support.google.com/publisherpolicies/answer/10437795)
- **Video game violence:** under Publisher Restrictions, gameplay counts as shocking only if it depicts torture, sexual violence, violence against minors, violence against prominent real-name persons, or violence based on protected characteristics. No restriction keyed to ESRB/PEGI rating was found. [primary] — [Google Publisher Restrictions](https://support.google.com/publisherpolicies/answer/10437795)
- **Effect of restrictions:** restricted content gets fewer eligible demand sources, likely earns less, may get no ads; Google Ads (advertiser) demand does not serve on it. [primary] — [Google Publisher Restrictions](https://support.google.com/publisherpolicies/answer/10437795)
- Other restriction categories that could be triggered by some Florida-Man-style stories: recreational drugs ("promotes substances that alter mental state"), alcohol misuse ("promotes irresponsible alcohol consumption"), weapons — note these are about *promoting* the products. [primary] — [Google Publisher Restrictions](https://support.google.com/publisherpolicies/answer/10437795)
- **Adult themes in family content (prohibited):** content made to look family-friendly but containing adult themes. [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)
- **Children / COPPA:** "COPPA applies to websites and services directed to children in the United States who are under the age of 13", also general-audience sites with actual knowledge of under-13 users. Tagging a site as child-directed disables interest-based and remarketing ads; Google "may begin to treat your site or app as child-directed" even without notice; tools "do not relieve any particular publisher of its obligations under the law". [primary] — [AdSense: COPPA / child-directed tagging](https://support.google.com/adsense/answer/3248194)

### Inferences
- Trademark ("GTA" in the name) is not an AdSense publisher-policy issue per the fetched policy list; it is a trademark-law issue (Take-Two/Rockstar) covered by other research. Running ads arguably strengthens a "use in commerce" argument for the rights holder. **[PRO]**
- Copyright is the most likely AdSense enforcement vector: verbatim copying of news headlines/ledes, news photos, GTA logos/screenshots/fonts/music. Rewritten neutral headlines with links to sources reduce, but do not remove, risk. The repo's background music should be confirmed as owned/licensed before monetizing.
- To stay out of "harasses/bullies" territory: avoid naming private individuals from crime stories, avoid mugshots, keep tone non-mocking about victims or groups (e.g., mental illness, homelessness, ethnicity).
- Expect some pages (graphic crimes) to be ad-restricted; a content filter excluding gore/sexual crimes/child victims would maximize ad eligibility.
- GTA's M/PEGI 18 rating plus crime theme makes a child-directed designation implausible; but the playful pixel-art style could attract minors. Not tagging as child-directed while stating the site is for adults/general audiences is an inference, not a Google requirement. **[PRO]** for COPPA "directed to children" analysis.

### Gaps
- No Google page found specifically on AdSense strike counts for DMCA (the repeat-infringer language above is from the Google Ads advertiser policy, not AdSense).
- No primary source on rating-based (ESRB/PEGI) ad restrictions; none appear in Publisher Restrictions.

---

## 3. "Unreliable and harmful claims" / misrepresentative content for a real-vs-fiction headline game

### Takeaway
Google's "unreliable and harmful claims" policy targets election, health, and climate claims, and "manipulated media" targets politics/social issues/matters of public concern; a clearly labeled fiction-vs-reality trivia game does not fit those categories, but labeling should make clear which headlines are fictional once revealed, and the operator must be identifiable (misrepresentation of the publisher is prohibited).

### Cited Findings
- Unreliable and harmful claims (prohibited): election claims that are "demonstrably false and could significantly undermine participation or trust"; content that "promotes harmful health claims"; content that "contradicts authoritative scientific consensus on climate change". [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)
- Manipulated media (prohibited): content that "deceives users through manipulated media related to politics, social issues, or matters of public concern". [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)
- Misrepresentative content: covers misleading representation and deceptive practices; content that "misrepresents, misstates, or conceals information about the publisher" is not allowed. [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)
- Enabling dishonest behavior (prohibited): content that "helps users to mislead others". [primary] — [Google Publisher Policies](https://support.google.com/publisherpolicies/answer/10502938)

### Inferences
- Labeling practices that reduce the misinformation/misrepresentation reading (inference): a persistent disclaimer ("Some headlines are from a video game and are fictional; answers are revealed after each guess"); answer reveal that states "FICTIONAL - from GTA [title]" vs "REAL - [outlet, date, link]"; no shareable card that shows a fictional headline without its label; never fabricate "real" headlines or attribute fictional ones to real outlets; avoid real public figures in fictional items; an About page naming the operator and stating the site is unofficial and not affiliated with Rockstar/Take-Two.
- Paraphrasing real headlines into "neutral" versions should not change factual content about real people (defamation risk is outside AdSense scope; **[PRO]**).

### Gaps
- No Google guidance found specifically on satire/quiz/"real or fake" game formats.

---

## 4. EEA/UK consent: Google EU User Consent Policy, certified CMP / TCF v2.2, ePrivacy and Greek rules

### Takeaway
To serve personalized AdSense ads to EEA/UK (and Swiss) visitors, a Google-certified CMP integrated with IAB TCF is mandatory since 16 Jan 2024 (Switzerland 31 Jul 2024); Google's own "Privacy & messaging" European regulations message qualifies. Separately, EU/Greek law requires prior consent for non-essential cookies/localStorage, and the Hellenic DPA requires reject to be as easy and prominent as accept.

### Cited Findings
- "a certified CMP integrated with the TCF is required when serving personalized ads to users in the EEA and UK" — as of 16 January 2024; Switzerland from 31 July 2024. [primary] — [AdSense: Google-certified CMP requirement](https://support.google.com/adsense/answer/13554116)
- "Only traffic from a certified CMP is eligible for personalized ads"; other traffic may still be eligible for non-personalized or limited ads where supported. [primary] — [AdSense: Google-certified CMP requirement](https://support.google.com/adsense/answer/13554116)
- Google's "Privacy & messaging" European regulations messages "are certified in accordance with the new TCF requirement"; Google encourages comparing CMP options. [primary] — [AdSense: Google-certified CMP requirement](https://support.google.com/adsense/answer/13554116)
- EU User Consent Policy (applies to end users in the EEA, UK and Switzerland): obtain "legally valid consent" for "the use of cookies or other local storage where legally required" and for collection/sharing/use of personal data for ad personalization; retain consent records; give clear revocation instructions; clearly identify each party that may collect/receive/use personal data and give prominent information about their use. No date shown. [primary] — [Google EU User Consent Policy](https://www.google.com/about/company/user-consent-policy/)
- Non-personalized ads use contextual signals; "When serving non-personalized ads, Google AdSense disallows all data used for personalization", but NPA still uses cookies/mobile ad identifiers for frequency capping and aggregated reporting, so consent for those cookies is required where legally required (UK, Switzerland, certain EEA countries under ePrivacy). [primary] — [AdSense: personalized and non-personalized ads](https://support.google.com/adsense/answer/9007336)
- ePrivacy Directive 2002/58/EC Art. 5(3): storing/accessing information on a user's terminal equipment requires prior informed consent unless strictly necessary for the service explicitly requested (covers cookies and localStorage). [statute, not re-fetched] — [EUR-Lex 32002L0058](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX:32002L0058)
- Greek implementation is Law 3471/2006 Art. 4(5) (as amended by Law 4070/2012). [statute, not re-fetched; secondary confirmation] — [Bird & Bird Global Cookie Review: Greece](https://twobirds.com/en/trending-topics/global-cookie-review/greece)
- Hellenic DPA Guidelines 1/2020 (Feb 2020): users must be able to accept or reject trackers "with the same number of actions ("clicks") and from the same level" (point C4); buttons "of the same size, highlight and color" (point C7). In May 2022 the DPA audited 30 informational websites, gave 15 days to comply, and noted it "can impose administrative penalties". [primary] — [Hellenic DPA press release, 9 May 2022](https://www.dpa.gr/en/enimerwtiko/press-releases/action-hellenic-dpa-informational-websites-cookies); DPA by-design page — [dpa.gr: cookies and trackers](https://www.dpa.gr/en/by-design/online-marketing-and-advertising-cookies-and-trackers)
- Cookie walls should be avoided per the Greek DPA's Feb 2020 guidelines. [secondary] — [IAPP: Greek DPA issues guidelines on cookies and trackers](https://www.iapp.org/news/a/greek-dpa-issues-guidelines-on-cookies-and-trackers); [CookieYes summary](https://www.cookieyes.com/blog/cookie-consent-requirements-greece/)

### Inferences
- Practical path: use AdSense "Privacy & messaging" > European regulations message (certified TCF CMP) with a first-layer "Do not consent"/"Reject" equal in prominence to "Consent" to meet the Greek DPA standard (Google's message supports a reject button option; verify the configuration). Do not block the game behind the banner (no cookie wall).
- The site's own non-essential localStorage (e.g., stats/streaks) may be "strictly necessary" only if it serves a function the user requested; analytics or music-preference storage should be reviewed. **[PRO]**
- Google Consent Mode v2 is primarily required for Google Ads/Analytics measurement; if the site adds Google Analytics, Consent Mode v2 signals are relevant. Not verified for AdSense-only setups this session.
- IAB TCF v2.2 is the current version expected by Google-certified CMPs (TCF v2.2 became mandatory for CMPs in late 2023); not re-verified with IAB documentation this session.

### Gaps
- IAB Europe TCF v2.2 policy documents not fetched.
- Consent Mode v2 requirements (March 2024) not fetched from Google's primary page.
- Full Greek text of DPA Guidelines 1/2020 not fetched; cookie-wall point rests on secondary summaries.

---

## 5. Privacy policy and legal notices (AdSense disclosures, GDPR, DSA, imprint, US state laws, COPPA)

### Takeaway
AdSense requires a privacy policy with specific third-party cookie disclosures; GDPR Arts 13 information is also needed; as an ad-funded site the operator is an "information society service" provider, so EU e-commerce "imprint" information (name, geographic address, email, VAT/registration if applicable) applies. DSA duties mainly bite only if the site hosts user content. US state laws: Google offers restricted data processing (RDP) and US-states messaging.

### Cited Findings
- **Required AdSense privacy-policy disclosures:** (1) "Third party vendors, including Google, use cookies to serve ads based on a user's prior visits" to your website or other websites; (2) "Google's use of advertising cookies enables it and its partners to serve ads to your users" based on visits to your and/or other sites; (3) users may "opt out of personalized advertising by visiting Ads Settings" (google.com/settings/ads), or alternatively www.aboutads.info/choices; (4) if third-party ad serving is enabled: name the vendors/ad networks, link to their sites, and explain opt-out. Google cannot suggest specific language; points to NAI and cookiechoices.org. [primary] — [AdSense: required content / privacy policy](https://support.google.com/adsense/answer/1348695)
- **GDPR Art. 13** (data collected from the data subject): controller identity/contact, purposes and legal basis, recipients, third-country transfers, retention, data-subject rights, right to withdraw consent, right to complain to a supervisory authority (in Greece, the Hellenic DPA). [statute, not re-fetched] — [EUR-Lex GDPR 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- **E-Commerce Directive 2000/31/EC Art. 5(1):** information society service providers must make easily, directly and permanently accessible at least: name; geographic address of establishment; contact details incl. email; trade register and number (if registered); supervisory authority (if activity subject to authorization); professional details for regulated professions; VAT identification number (if VAT-liable). Recital 18 states information society services extend to services not remunerated by their recipients where they represent an economic activity (e.g., funded by advertising). [statute, not re-fetched] — [EUR-Lex consolidated 2000/31 (PDF)](https://eur-lex.europa.eu/eli/dir/2000/31/2024-02-17/eng/pdf)
- Greece transposed the E-Commerce Directive via Presidential Decree 131/2003 ("Adjustment to Directive 2000/31"); Article 4 text not retrievable in English this session. [primary listing] — [WIPO Lex: P.D. 131/2003](https://www.wipo.int/wipolex/en/legislation/details/7045)
- **DSA:** Section 1 obligations (Art. 11 points of contact for authorities; Art. 12 points of contact for recipients) apply to all providers of intermediary services; Art. 16 notice-and-action applies to hosting services; the Art. 19 micro/small-enterprise exemption sits in the online-platform section. Secondary sources conflict on whether micro enterprises are exempt from some duties. [secondary] — [Slovenian regulator AKOS: obligations for all intermediary services](https://www.akos-rs.si/en/digital-services/explore/for-service-providers/obligations-for-all-providers-of-intermediary-services); [Taylor Wessing overview](https://www.taylorwessing.com/de/interface/2022/the-eus-digital-services-act/digital-services-act---an-overview); DSA text [EUR-Lex 2022/2065](https://eur-lex.europa.eu/eli/reg/2022/2065/oj) [statute, not re-fetched]
- **US state privacy laws (AdSense tools):** Google added service-provider terms "effective January 1, 2023"; with restricted data processing (RDP), "AdSense will not serve ads that are based on a user's prior behavior"; RDP can be enabled for US states or globally, via CMP signals (Google recommends IAB Global Privacy Platform, GPP; US Privacy String deprecated by IAB Jan 2024) or per-request ad tags (e.g., to honor a "Do Not Sell My Personal Information" link); "Privacy & messaging > US states regulations" lets publishers review ad partners and offers messaging. Whether passing the signal satisfies legal obligations is the publisher's decision. [primary] — [AdSense: US state privacy laws / RDP](https://support.google.com/adsense/answer/9560818)
- **COPPA:** see section 2 — [AdSense: COPPA](https://support.google.com/adsense/answer/3248194)

### Inferences
- A trivia site where users only click answers (no comments, uploads, usernames, or leaderboards with free-text names) is likely not a "hosting service" under the DSA (it doesn't store information provided by recipients), so Arts 16+ would not apply; if leaderboards/nicknames/comments are added, DSA hosting duties (notice-and-action, statements of reasons) likely start. Art. 11/12 points of contact apply only if the site qualifies as an intermediary service at all. **[PRO]**
- An imprint/"Legal notice" page with operator name, geographic address, and email is the safe default once ads make the site an economic activity; a Greek individual may prefer a business/registered address. **[PRO]**
- CCPA thresholds (e.g., revenue or volume of consumers' data) are unlikely to be met by a small site, but using Google's RDP/US-states message is a low-cost hedge. Thresholds not verified this session.

### Gaps
- Exact Art. 4 wording of Greek P.D. 131/2003 not retrieved.
- CCPA/CPRA applicability thresholds and "sale/share" analysis for ad cookies not fetched from CPPA/California sources.
- Whether Greece's national DSA coordinator (EETT) has issued guidance on small sites not researched.

---

## 6. Business and tax: AdSense payouts to a Greek individual

### Takeaway
Google collects US tax info (W-8BEN for non-US individuals) and withholds US tax only on revenue from US users; Greek tax registration (AFM, starting business activity with a KAD at AADE for recurring income) could not be confirmed from official sources and must go to an accountant.

### Cited Findings
- Google "has a responsibility under Chapter 3 of the U.S. Internal Revenue Code to collect tax information" and to "deduct taxes when they generate revenue from buyers in the U.S."; W-8BEN is for non-US individual beneficial owners and "may be used to claim treaty benefits"; a treaty claim requires a Foreign TIN (e.g., Greek AFM, inference) or US TIN; Form 1042-S issued if US-source income received. Google LLC says publishers "should not be required to invoice us for VAT". [primary] — [AdSense: tax information (Google LLC)](https://support.google.com/adsense/answer/1322037?hl=en)
- With a valid non-US form, only revenue earned from US users is subject to US withholding/reporting; without a valid W-8/W-9 the default withholding is generally 30%. [primary via search snippet] — [Google corporate suppliers: US reporting & withholding](https://support.google.com/corporate-suppliers/answer/10571785?hl=en); [US reporting & withholding FAQs](https://support.google.com/corporate-suppliers/answer/10569666?hl=en)
- Third-party guidance cites a 24% rate for individuals without a W-8 on file. [secondary] — [vidIQ](https://vidiq.com/blog/post/non-u-s-creators-24-percent-tax-youtube-revenue/)
- AADE (28 Aug 2025) simplified registering/changing/discontinuing a KAD and VAT regime in one step through myAADE "Μεταβολή Στοιχείων Επιχείρησης". [primary, from search snippet] — [AADE press release 28.08.2025 (PDF)](https://www.aade.gr/sites/default/files/2025-08/dt_28.08.2025..pdf)
- IRS instructions for Form W-8BEN (official) — [IRS: About Form W-8BEN](https://www.irs.gov/forms-pubs/about-form-w-8-ben) [not fetched this session]

### Inferences
- The US-Greece income tax treaty and whether AdSense income counts as business profits (0% US withholding with a treaty claim) vs other categories is unresolved in official sources found. **[PRO]**
- Recurring AdSense income for a Greek resident is commonly treated as business income requiring "έναρξη εργασιών" (start of business) with an appropriate KAD, plus VAT and EFKA (social insurance) implications; this was not confirmed by an official AADE source this session. **[PRO - logistis]**
- The contracting entity matters: EEA publishers typically contract with Google Ireland, whose tax/VAT-invoicing terms differ from the Google LLC page above; check "Payments > Settings" in AdSense.

### Gaps
- No official AADE guidance found on AdSense/online-ad income for individuals or the applicable KAD.
- Google Ireland tax/VAT page for EEA publishers not fetched.
- DAC7 does not appear relevant (it targets platform sellers), but was not verified.

---

## 7. Alternatives to AdSense and safer monetization

### Takeaway
Developer-focused networks (EthicalAds, Carbon) are curated and privacy-friendlier but narrow-audience; Ezoic and similar have site-size/approval requirements; donations avoid ad-policy and consent complexity but do not clearly remove the commercial character for trademark purposes.

### Cited Findings
- **EthicalAds:** their ad should be the only ad on the page; placements should achieve at least 0.1% CTR; new sites start with unpaid ads until approved for paid ads; no traffic minimum found in docs. Audience is developer-focused. [primary] — [EthicalAds Publisher Policy](https://ethicaladsio.readthedocs.io/publisher-policy/); [EthicalAds Publisher's Guide](https://www.ethicalads.io/publisher-guide/)
- **Ezoic:** publishers monetizing before 19 Feb 2026 are grandfathered "regardless of their current site size" (implying size requirements for new sign-ups; current threshold not found); requirements include ads.txt with Ezoic reseller lines, a privacy policy accessible on every page, and original content. [primary] — [Ezoic site requirements for monetization](https://support.ezoic.com/kb/article/ezoic-site-requirements-for-monetization); [Ezoic compliance checklist](https://support.ezoic.com/kb/article/compliance-and-quality-checklist-for-ezoic-monetization)
- **Carbon Ads:** described as a curated, invite-only network run by BuySellAds. [secondary] — [DEV Community: AdSense alternatives 2026](https://dev.to/kim_kelsi_b2078fa69a/best-adsense-alternatives-for-small-publishers-in-2026-18ah)

### Inferences
- Any ad network serving personalized ads in the EEA brings the same ePrivacy/GDPR consent obligations; EthicalAds-style contextual, cookieless ads reduce consent scope (verify their current cookie practices).
- Donations (Ko-fi/Patreon/GitHub Sponsors) avoid AdSense content review and TCF/CMP requirements, but tax obligations still apply to the income, and the trademark question (commercial use of "GTA") is not resolved by donations alone; publisher policies of Rockstar/Take-Two on fan content are covered by other research. **[PRO]**

### Gaps
- Media.net requirements not researched (no results fetched).
- Carbon Ads official publisher criteria not found.
- No source found on whether donations count as "commercial use" for EU/US trademark law.
