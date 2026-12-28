# Village Command Centre Data Requirements

The VCC is one merged dashboard on `#/home`. Required blank forms are
available in the dashboard and submit to `/api/mana-hakku/vcc/forms/{form_type}`.

## Required blank forms

| Form | Required fields | Consent | Retention / status |
|---|---|---|---|
| Resident registration | Full name, phone, village | Required | Server account and consent; Aadhaar/OTP provider pending |
| Discussion thread | Title, body, village | Required | Public text only; identity remains private |
| Emergency request | Type, timestamp, consent | Required | Server record; dispatch provider pending |
| Women's private SOS | Description, location, contact | Required | Confidential; authorized access only |
| Crime/legal report | Category, description, location, date/time | Required | Confidential; police provider pending |
| Healthcare centre | Name, address, verification reference | Required | Only verified centre records may publish |
| Appointment | Centre ID, date, time, patient reference | Required | Healthcare provider pending |
| Education complaint | Category, description, age group | Required | Safeguarding reviewer access only |
| Official rating | Transaction ID, official ID, stars | Required | Verified transaction linkage required |
| Volunteer assignment | Request ID, department, lead ID | Required | Mandal Assistant authorization required |
| Performance record | Period start/end, completed, due | Required | Human review required below 49% |
| Integration setup | Provider, purpose, approval owner | Required | Credentials and approval remain external |

## External provider records

The VCC integration table records:

- Provider name and purpose.
- Status: `not_configured`, `configured`, `unavailable`, or `live`.
- Required credentials.
- Approval owner.
- Minimum required data fields.
- Consent requirement.
- Retention policy.
- Last verified time.
- Verification note.

No provider is marked `live` by default.

## Provider minimum data

| Provider | Minimum data |
|---|---|
| Aadhaar/approved identity | Consent, approved verification reference, result, expiry, audit reference |
| OTP | Phone/email, purpose, attempt metadata, expiry, delivery status |
| Ambulance | Consent, timestamp, location, incident category, contact, request reference |
| Police/legal | Category, description, location, date/time, evidence reference, contact, case reference |
| Hospital | Verified centre ID, doctor/service, slot, patient reference, consent, appointment status |
| WhatsApp | Opt-in, recipient reference, template ID, language, delivery status, provider message ID |
| AI | Prompt, language, purpose, consent, conversation reference, provider/model, safety state |
| Government notice | Source, notice reference, publication date, location, status, approval reference |

## Non-negotiable boundaries

- Do not store Aadhaar numbers, OTP values, biometrics, or unnecessary identity
  information in browser storage.
- Do not claim ambulance dispatch, police submission, hospital verification,
  WhatsApp delivery, government publication, or AI provider availability
  without a verified provider response.
- The VCC uses server state when available and explicitly reports server
  unavailable when the API cannot be reached.
