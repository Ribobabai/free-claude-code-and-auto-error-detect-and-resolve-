/* Required blank VCC forms with API submission and explicit offline draft status. */
(() => {
  "use strict";

  const U = window.PalasaUI;
  const API = window.PalasaApi;

  const FORMS = {
    resident_registration: [
      ["full_name", "పూర్తి పేరు / Full name", "text", true],
      ["phone", "ఫోన్ / Phone", "tel", true],
      ["village", "గ్రామం / Village", "text", true],
    ],
    discussion_thread: [
      ["title", "శీర్షిక / Title", "text", true],
      ["body", "సందేశం / Message", "textarea", true],
      ["village", "గ్రామం / Village", "text", true],
    ],
    emergency_request: [
      ["request_type", "అత్యవసర రకం / Emergency type", "text", true],
      ["timestamp", "సమయం / Timestamp", "datetime-local", true],
      ["location", "స్థానం / Location", "text", false],
      ["contact", "సంప్రదింపు / Contact", "tel", false],
    ],
    womens_private_sos: [
      ["description", "ఏం జరిగింది / What happened", "textarea", true],
      ["location", "ప్రస్తుత స్థానం / Current location", "text", true],
      ["contact", "సంప్రదింపు / Contact", "tel", true],
    ],
    crime_legal_report: [
      ["category", "సంఘటన రకం / Incident category", "text", true],
      ["description", "వివరణ / Description", "textarea", true],
      ["location", "స్థానం / Location", "text", true],
      ["date_time", "తేదీ & సమయం / Date & time", "datetime-local", true],
      ["evidence", "సాక్ష్యం లింక్ / Evidence reference", "text", false],
    ],
    healthcare_centre: [
      ["name", "కేంద్రం పేరు / Centre name", "text", true],
      ["address", "చిరునామా / Address", "text", true],
      ["verification_reference", "ధృవీకరణ సూచన / Verification reference", "text", true],
      ["services", "సేవలు / Services", "textarea", false],
    ],
    appointment: [
      ["centre_id", "కేంద్రం ID / Centre ID", "text", true],
      ["date", "తేదీ / Date", "date", true],
      ["time", "సమయం / Time", "time", true],
      ["patient_reference", "రోగి సూచన / Patient reference", "text", true],
    ],
    education_complaint: [
      ["category", "సంఘటన రకం / Category", "text", true],
      ["description", "వివరణ / Description", "textarea", true],
      ["age_group", "వయస్సు సమూహం / Age group", "text", true],
      ["safeguarding_contact", "సురక్ష సమర్పణ / Safeguarding contact", "text", false],
    ],
    official_rating: [
      ["transaction_id", "సేవ లావాదేవీ ID / Service transaction ID", "text", true],
      ["official_id", "అధికారి ID / Official ID", "text", true],
      ["stars", "రేటింగ్ 1–5 / Rating 1–5", "number", true],
      ["comment", "సమీక్ష / Review", "textarea", false],
    ],
    volunteer_assignment: [
      ["request_id", "అభ్యర్థన ID / Request ID", "text", true],
      ["department", "శాఖ / Department", "text", true],
      ["lead_user_id", "స్వచ్ఛంద నేత ID / Lead ID", "text", true],
      ["official_user_id", "అధికారి ID / Official ID", "text", false],
    ],
    performance_record: [
      ["period_start", "కాలం ప్రారంభం / Period start", "date", true],
      ["period_end", "కాలం ముగింపు / Period end", "date", true],
      ["completed", "పూర్తైన పనులు / Completed", "number", true],
      ["due", "మొత్తం పనులు / Total due", "number", true],
    ],
    integration_setup: [
      ["provider_name", "ప్రొవైడర్ / Provider", "text", true],
      ["purpose", "ఉద్దేశ్యం / Purpose", "text", true],
      ["approval_owner", "అనుమతి బాధ్యత / Approval owner", "text", true],
      ["required_credentials", "అవసరమైన క్రెడెన్షియల్స్ / Required credentials", "textarea", false],
    ],
  };

  function fieldNode(name, label, type, required) {
    const wrap = U.el("label", { class: "vcc-field" });
    wrap.append(U.el("span", {}, [`${label}${required ? " *" : ""}`]));
    const input = type === "textarea"
      ? U.el("textarea", { name, required: required ? true : false })
      : U.el("input", { name, type, required: required ? true : false });
    wrap.append(input);
    return { wrap, input };
  }

  function render(formType, mount) {
    const fields = FORMS[formType];
    if (!fields) {
      mount.append(U.el("p", { class: "hint" }, ["Unknown VCC form / తెలియని VCC ఫారం"]));
      return;
    }

    const form = U.el("form", { class: "vcc-form" });
    const inputs = {};
    for (const [name, label, type, required] of fields) {
      const node = fieldNode(name, label, type, required);
      inputs[name] = node.input;
      form.append(node.wrap);
    }

    const consent = U.el("label", { class: "phase2-check" });
    const consentInput = U.el("input", { type: "checkbox", required: true });
    consent.append(consentInput, U.el("span", {}, ["I consent to this demo data submission / ఈ ప్రదర్శన డేటాకు సమ్మతి"]));
    form.append(consent);

    const result = U.el("p", { class: "phase2-result hidden", role: "status" });
    const submit = U.el("button", { class: "btn btn-primary", type: "submit" }, ["Save required data / అవసరమైన డేటా సేవ్ చేయండి"]);
    form.append(submit, result);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!consentInput.checked) {
        U.toast("Consent required / సమ్మతి అవసరం");
        return;
      }
      const data = {};
      for (const [name] of fields) data[name] = inputs[name].value.trim();
      const payload = {
        idempotency_key: `${formType}-${Date.now()}`,
        consent: true,
        data,
      };

      try {
        const response = await API.request(`/api/mana-hakku/vcc/forms/${formType}`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        result.textContent = `Saved. Reference: ${response.id}`;
      } catch (error) {
        result.textContent = `Server unavailable — not saved. ${error.message}`;
      }
      result.classList.remove("hidden");
    });

    mount.append(form);
  }

  window.PalasaVccForms = { render, FORMS };
})();
