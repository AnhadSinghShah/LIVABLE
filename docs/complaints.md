# What's not working: photo complaints, tracking and public accountability

Bhopal and Dehradun. Built in steps; this page grows with them. Nothing is offered to visitors until `reportOpen` in `frontend/config.js` is `true`.

## Where a complaint goes

`frontend/<city>/channels.json` holds each department's official channels, which department takes which need, the next step (CM Helpline) and official time limits. The rules are at its top. LIVABLE sends to `official` email addresses only.

| City | Department | Email | WhatsApp | Website | Sent by LIVABLE? |
|---|---|---|---|---|---|
| Bhopal | Municipal Corporation (BMC) | support@bmconline.gov.in, official | unknown | unknown | Yes |
| Bhopal | MPCZ, power | secitybhopal@gmail.com, official | 0755 255 1222, official | Register Complaint, official | Yes |
| Dehradun | Nagar Nigam | nagarnigam.ddn@gmail.com, official | unknown | unknown | Yes |
| Dehradun | Jal Sansthan, water | seurban-ujs-uk@nic.in, likely | unknown | Online Complaint, official | No |
| Dehradun | UPCL, power | customercare@upcl.org, official | unknown | Complaint Registration, official | Yes |

"Official" means an official page prints the address for that office. None of these pages promises that the address takes complaints. A call to each office is the way to find out.

### Time limits

- **Madhya Pradesh.** The CM Helpline publishes a limit for each kind of complaint. LIVABLE stores the first officer's limit: 2 days for dirty water, 7 for garbage, sewage, streetlights and stray animals, 10 for power, 15 for water supply and road repair. It counts from the day the helpline takes the complaint, not from LIVABLE's email.
- **Uttarakhand.** The CM Helpline pages read on 26 December 2026 print no limit. UPCL's procedure gives up to 24 hours for city power faults.
- Everything else uses "check after 3 days", which is LIVABLE's suggestion and always says so.

### Still unknown

- WhatsApp: BMC, Nagar Nigam Dehradun, Jal Sansthan, UPCL.
- Online complaint page: BMC, Nagar Nigam Dehradun.
- Jal Sansthan: an email that takes complaints for the whole city.
- Who clears a blocked sewer in Dehradun. Jal Sansthan is "likely": its documents list sewer connections, but no page read names it for blockages.
- Who takes roads, parks, toilets and encroachment in Dehradun: Nagar Nigam is "likely".
- Email addresses of councillors. BMC and Nagar Nigam Dehradun print phone numbers only.

### The nightly check

`check-channels.yml` runs `backend/scripts/check_channels.py`: it opens each source page and looks for the address. Changes go to the owner's private Telegram, once. BMC's site is drawn by a script and two other pages need a person, so those are due for a re-read after 90 days.
