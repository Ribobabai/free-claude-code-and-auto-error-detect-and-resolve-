"""Mana Hakku live API routes."""

from __future__ import annotations

import json
import secrets
from copy import deepcopy
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from .auth import AuthService, SESSION_COOKIE, get_current_user, require_roles
from .database import Database
from .schemas.vcc import IntegrationStatusRequest, VccFormRequest


router = APIRouter()


class RegisterRequest(BaseModel):
    identifier: str
    password: str
    full_name: str
    phone: str
    village: str = "Brahmanatharla"


class LoginRequest(BaseModel):
    identifier: str
    password: str
    totp_code: str | None = None


class StateRequest(BaseModel):
    data: dict[str, Any]


class TokenRequest(BaseModel):
    person_id: str
    topic_id: str
    text: str
    village: str
    phone: str
    lname: str | None = None
    rep_visit: bool = False
    voice_label: str | None = None
    channel: str = "text"


class ChatRequest(BaseModel):
    body: str
    village: str = "Brahmanatharla"
    kind: str = "text"


class SOSRequest(BaseModel):
    text: str
    village: str = "Brahmanatharla"
    phone: str
    name: str | None = None
    location: str | None = None


class EmergencyRequest(BaseModel):
    request_type: str
    village: str = "Brahmanatharla"
    consent: bool
    location: dict[str, Any] | None = None
    incident: dict[str, Any] | None = None
    contact: str | None = None


class AppointmentRequest(BaseModel):
    centre_id: str
    appointment_date: str
    appointment_time: str
    citizen_id: str | None = None


class EducationRequest(BaseModel):
    category: str
    description: str
    village: str = "Brahmanatharla"
    citizen_id: str | None = None


class RatingRequest(BaseModel):
    transaction_id: str
    official_id: str
    citizen_id: str | None = None
    stars: int = Field(ge=1, le=5)
    comment: str | None = None


class VolunteerRequest(BaseModel):
    request_id: str
    department: str
    lead_user_id: str | None = None
    official_user_id: str | None = None


class PerformanceRequest(BaseModel):
    period_start: str
    period_end: str
    completed: int = Field(ge=0)
    due: int = Field(ge=1)


def database(request: Request) -> Database:
    return request.app.state.mana_hakku_db


def auth(request: Request) -> AuthService:
    return request.app.state.mana_hakku_auth


def now() -> str:
    return datetime.now(UTC).isoformat()


def safe_public_state(data: dict[str, Any]) -> dict[str, Any]:
    public = deepcopy(data)
    public.pop("sos", None)
    public.pop("cards", None)
    for ticket in public.get("tickets", []):
        ticket.pop("phone", None)
        ticket.pop("lname", None)
    for message in public.get("chat", []):
        message.pop("phone", None)
    return public


def new_reference(prefix: str) -> str:
    return f"{prefix}-{secrets.token_urlsafe(10)}"


VCC_FORM_REQUIRED_FIELDS = {
    "resident_registration": ("full_name", "phone", "village"),
    "discussion_thread": ("title", "body", "village"),
    "emergency_request": ("request_type", "timestamp", "consent"),
    "womens_private_sos": ("description", "location", "contact"),
    "crime_legal_report": ("category", "description", "location", "date_time"),
    "healthcare_centre": ("name", "address", "verification_reference"),
    "appointment": ("centre_id", "date", "time", "patient_reference"),
    "education_complaint": ("category", "description", "age_group"),
    "official_rating": ("transaction_id", "official_id", "stars"),
    "volunteer_assignment": ("request_id", "department", "lead_user_id"),
    "performance_record": ("period_start", "period_end", "completed", "due"),
    "integration_setup": ("provider_name", "purpose", "approval_owner"),
}


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "healthy"}


@router.get("/vcc/overview")
def vcc_overview(request: Request) -> dict[str, object]:
    residents = database(request).fetch_one(
        "SELECT COUNT(*) AS n FROM residents"
    )["n"]
    requests_count = database(request).fetch_one(
        "SELECT COUNT(*) AS n FROM requests"
    )["n"]
    completed = database(request).fetch_one(
        "SELECT COUNT(*) AS n FROM requests WHERE status = 'done'"
    )["n"]
    return {
        "village": "Brahmanatharla",
        "mandal": "Palasa",
        "district": "Srikakulam",
        "state": "Andhra Pradesh",
        "mode": "live_api",
        "statistics": {
            "registered_residents": residents,
            "unique_verified_accounts": residents,
            "active_users": 0,
            "website_visits": None,
            "registrations_this_month": 0,
            "completed_requests": completed,
            "total_requests": requests_count,
        },
        "measurement_note": "Website visits, unique browsers, active users, and verified residents are separate measurements.",
    }


@router.get("/vcc/calendar")
def vcc_calendar(request: Request) -> dict[str, object]:
    rows = database(request).fetch_all(
        "SELECT id, day_index, title_te, title_en, start_time, end_time, "
        "location, responsible_official, status, source_type "
        "FROM vcc_calendar_events ORDER BY day_index"
    )
    return {"events": [dict(row) for row in rows]}


@router.post("/vcc/forms/{form_type}", status_code=201)
def save_vcc_form(
    form_type: str,
    payload: VccFormRequest,
    request: Request,
    response: Response,
) -> dict[str, object]:
    required = VCC_FORM_REQUIRED_FIELDS.get(form_type)
    if required is None:
        raise HTTPException(status_code=404, detail="unknown VCC form")
    if not payload.consent:
        raise HTTPException(status_code=400, detail="consent required")
    missing = [field for field in required if field not in payload.data]
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"missing required fields: {', '.join(missing)}",
        )

    existing = database(request).fetch_one(
        "SELECT id, form_type, status, data_json, created_at FROM vcc_forms "
        "WHERE idempotency_key = ?",
        (payload.idempotency_key,),
    )
    if existing:
        response.status_code = 200
        return {
            "id": existing["id"],
            "form_type": existing["form_type"],
            "status": existing["status"],
            "idempotent": True,
        }

    form_id = f"vcc-form-{secrets.token_urlsafe(12)}"
    database(request).execute(
        "INSERT INTO vcc_forms "
        "(id, form_type, idempotency_key, consent, data_json, status, created_at) "
        "VALUES (?, ?, ?, 1, ?, 'saved', ?)",
        (
            form_id,
            form_type,
            payload.idempotency_key,
            json.dumps(payload.data, ensure_ascii=False),
            now(),
        ),
    )
    return {
        "id": form_id,
        "form_type": form_type,
        "status": "saved",
        "idempotent": False,
    }


@router.get("/vcc/forms/{form_type}")
def get_vcc_forms(
    form_type: str,
    request: Request,
    _user: dict[str, object] = Depends(require_roles("mandal_assistant")),
) -> list[dict[str, object]]:
    rows = database(request).fetch_all(
        "SELECT id, form_type, status, data_json, created_at "
        "FROM vcc_forms WHERE form_type = ? ORDER BY created_at DESC",
        (form_type,),
    )
    output = []
    for row in rows:
        item = dict(row)
        item["data"] = json.loads(item.pop("data_json"))
        output.append(item)
    return output


@router.get("/vcc/integrations")
def vcc_integrations(request: Request) -> dict[str, object]:
    rows = database(request).fetch_all(
        "SELECT provider_name, purpose, status, required_credentials, "
        "approval_owner, required_data_fields, consent_required, retention, "
        "last_verified_at, verification_note "
        "FROM integration_requirements ORDER BY provider_name"
    )
    integrations = []
    for row in rows:
        item = dict(row)
        item["required_data_fields"] = json.loads(item["required_data_fields"])
        integrations.append(item)
    return {"integrations": integrations}


@router.post("/vcc/integrations/{provider_name}/status")
def update_vcc_integration_status(
    provider_name: str,
    payload: IntegrationStatusRequest,
    request: Request,
    user: dict[str, object] = Depends(require_roles("mandal_assistant")),
) -> dict[str, object]:
    allowed = {"not_configured", "configured", "unavailable", "live"}
    if payload.status not in allowed:
        raise HTTPException(status_code=400, detail="invalid integration status")
    existing = database(request).fetch_one(
        "SELECT status FROM integration_requirements WHERE provider_name = ?",
        (provider_name,),
    )
    if existing is None:
        raise HTTPException(status_code=404, detail="integration not found")
    timestamp = now()
    database(request).execute(
        "UPDATE integration_requirements SET status = ?, last_verified_at = ? "
        "WHERE provider_name = ?",
        (payload.status, timestamp, provider_name),
    )
    database(request).execute(
        "INSERT INTO integration_status_history "
        "(id, provider_name, old_status, new_status, actor_id, note, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (
            f"int-history-{secrets.token_urlsafe(12)}",
            provider_name,
            existing["status"],
            payload.status,
            user["id"],
            payload.note,
            timestamp,
        ),
    )
    return {
        "provider_name": provider_name,
        "status": payload.status,
        "last_verified_at": timestamp,
    }


@router.get("/locations")
def locations(request: Request) -> list[dict[str, object]]:
    rows = database(request).fetch_all(
        "SELECT id, state, district, city, mandal, village, supported "
        "FROM locations ORDER BY supported DESC, village"
    )
    return [dict(row) for row in rows]


@router.post("/auth/register", status_code=201)
def register(payload: RegisterRequest, request: Request) -> dict[str, object]:
    try:
        return auth(request).register(
            identifier=payload.identifier,
            password=payload.password,
            full_name=payload.full_name,
            phone=payload.phone,
            village=payload.village,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post("/auth/login")
def login(payload: LoginRequest, request: Request, response: Response) -> dict[str, object]:
    try:
        session = auth(request).login(
            identifier=payload.identifier,
            password=payload.password,
            totp_code=payload.totp_code,
        )
    except ValueError as error:
        raise HTTPException(status_code=401, detail=str(error)) from error
    response.set_cookie(
        SESSION_COOKIE,
        session["id"],
        httponly=True,
        samesite="lax",
        secure=request.url.scheme == "https",
        max_age=8 * 60 * 60,
    )
    return {"authenticated": True, "csrf_token": session["csrf_token"]}


@router.post("/auth/logout")
def logout(request: Request, response: Response) -> dict[str, bool]:
    session_id = request.cookies.get(SESSION_COOKIE)
    if session_id:
        auth(request).logout(session_id)
    response.delete_cookie(SESSION_COOKIE)
    return {"logged_out": True}


@router.get("/auth/me")
def me(request: Request) -> dict[str, object]:
    user = get_current_user(request)
    return {
        "id": user["id"],
        "identifier": user["identifier"],
        "full_name": user["full_name"],
        "village_id": user["village_id"],
        "roles": user["roles"],
    }


@router.get("/state")
def get_state(request: Request) -> dict[str, Any]:
    row = database(request).fetch_one(
        "SELECT data_json FROM app_state WHERE key = 'public'",
    )
    if row is None:
        return {"data": {}}
    return {"data": json.loads(row["data_json"])}


@router.put("/state")
def put_state(payload: StateRequest, request: Request) -> dict[str, bool]:
    public = safe_public_state(payload.data)
    database(request).execute(
        "INSERT INTO app_state (key, data_json, updated_at) "
        "VALUES ('public', ?, ?) "
        "ON CONFLICT(key) DO UPDATE SET data_json = excluded.data_json, "
        "updated_at = excluded.updated_at",
        (json.dumps(public, ensure_ascii=False), now()),
    )
    return {"saved": True}


@router.post("/tokens", status_code=201)
def create_token(payload: TokenRequest, request: Request) -> dict[str, object]:
    location = database(request).fetch_one(
        "SELECT id FROM locations WHERE village = ? AND supported = 1",
        (payload.village,),
    )
    if location is None:
        raise HTTPException(status_code=400, detail="unsupported village")

    with database(request).connect() as connection:
        count = connection.execute("SELECT COUNT(*) FROM requests").fetchone()[0]
        token_no = f"P-{count + 145:04d}"
        request_id = f"request-{secrets.token_urlsafe(12)}"
        reference = new_reference("MH")
        timestamp = now()
        connection.execute(
            "INSERT INTO requests "
            "(id, reference, village_id, citizen_id, category, status, title, "
            "description, phone_private, channel, created_at, updated_at) "
            "VALUES (?, ?, ?, NULL, ?, 'open', ?, ?, ?, ?, ?, ?)",
            (
                request_id,
                reference,
                location["id"],
                payload.topic_id,
                payload.topic_id,
                payload.text,
                payload.phone,
                payload.channel,
                timestamp,
                timestamp,
            ),
        )
        connection.execute(
            "INSERT INTO board_posts "
            "(id, request_id, public_text, status, me_too_count, created_at) "
            "VALUES (?, ?, ?, 'open', 0, ?)",
            (
                f"board-{secrets.token_urlsafe(12)}",
                request_id,
                payload.text,
                timestamp,
            ),
        )
        connection.commit()

    return {
        "id": request_id,
        "token_no": token_no,
        "reference": reference,
        "status": "open",
        "village": payload.village,
        "topic_id": payload.topic_id,
        "created_at": timestamp,
    }


@router.get("/tokens/{request_id}")
def get_token(request_id: str, request: Request) -> dict[str, object]:
    row = database(request).fetch_one(
        "SELECT id, reference, category, status, title, description, "
        "created_at, updated_at FROM requests WHERE id = ?",
        (request_id,),
    )
    if row is None:
        raise HTTPException(status_code=404, detail="token not found")
    return dict(row)


@router.post("/chat/messages", status_code=201)
def post_chat(payload: ChatRequest, request: Request) -> dict[str, object]:
    body = payload.body.strip()
    filler = {"hi", "gm", "good", "nice", "ok", "bye", "thanks", "hello"}
    if payload.kind == "text" and (len(body) < 5 or body.lower() in filler):
        raise HTTPException(status_code=400, detail="real problem required")
    location = database(request).fetch_one(
        "SELECT id FROM locations WHERE village = ? AND supported = 1",
        (payload.village,),
    )
    if location is None:
        raise HTTPException(status_code=400, detail="unsupported village")
    message_id = f"chat-{secrets.token_urlsafe(12)}"
    timestamp = now()
    database(request).execute(
        "INSERT INTO chat_messages "
        "(id, village_id, citizen_id, kind, body, created_at) "
        "VALUES (?, ?, NULL, ?, ?, ?)",
        (message_id, location["id"], payload.kind, body, timestamp),
    )
    return {"id": message_id, "kind": payload.kind, "body": body, "created_at": timestamp}


@router.get("/chat/messages")
def chat_messages(request: Request) -> list[dict[str, object]]:
    rows = database(request).fetch_all(
        "SELECT id, kind, body, created_at FROM chat_messages "
        "ORDER BY created_at DESC LIMIT 100"
    )
    return [dict(row) for row in rows]


@router.get("/board")
def board(request: Request) -> list[dict[str, object]]:
    rows = database(request).fetch_all(
        "SELECT b.id, b.request_id, b.public_text, b.status, "
        "b.me_too_count, b.created_at FROM board_posts b "
        "ORDER BY b.created_at DESC"
    )
    return [dict(row) for row in rows]


@router.post("/board/{post_id}/me-too")
def me_too(post_id: str, request: Request) -> dict[str, object]:
    row = database(request).fetch_one(
        "SELECT me_too_count FROM board_posts WHERE id = ?",
        (post_id,),
    )
    if row is None:
        raise HTTPException(status_code=404, detail="board post not found")
    database(request).execute(
        "UPDATE board_posts SET me_too_count = me_too_count + 1 WHERE id = ?",
        (post_id,),
    )
    return {"id": post_id, "me_too_count": row["me_too_count"] + 1}


@router.post("/sos", status_code=201)
def create_sos(payload: SOSRequest, request: Request) -> dict[str, object]:
    location = database(request).fetch_one(
        "SELECT id FROM locations WHERE village = ? AND supported = 1",
        (payload.village,),
    )
    if location is None:
        raise HTTPException(status_code=400, detail="unsupported village")
    case_ref = new_reference("SOS")
    case_id = f"sos-{secrets.token_urlsafe(12)}"
    private = {
        "text": payload.text,
        "phone": payload.phone,
        "name": payload.name,
        "location": payload.location,
    }
    database(request).execute(
        "INSERT INTO sos_cases "
        "(id, case_ref, citizen_id, village_id, status, private_json, created_at) "
        "VALUES (?, ?, NULL, ?, 'new', ?, ?)",
        (case_id, case_ref, location["id"], json.dumps(private), now()),
    )
    return {"id": case_id, "case_ref": case_ref, "status": "new"}


@router.post("/emergency", status_code=201)
def create_emergency(payload: EmergencyRequest, request: Request) -> dict[str, object]:
    if not payload.consent:
        raise HTTPException(status_code=400, detail="consent required")
    location = database(request).fetch_one(
        "SELECT id FROM locations WHERE village = ? AND supported = 1",
        (payload.village,),
    )
    if location is None:
        raise HTTPException(status_code=400, detail="unsupported village")
    case_ref = new_reference("EM")
    request_id = f"emergency-{secrets.token_urlsafe(12)}"
    timestamp = now()
    database(request).execute(
        "INSERT INTO emergency_requests "
        "(id, case_ref, request_type, citizen_id, village_id, location_json, "
        "incident_json, status, dispatch_provider_status, created_at, updated_at) "
        "VALUES (?, ?, ?, NULL, ?, ?, ?, 'submitted', 'not_configured', ?, ?)",
        (
            request_id,
            case_ref,
            payload.request_type,
            location["id"],
            json.dumps(payload.location or {}),
            json.dumps(payload.incident or {}),
            timestamp,
            timestamp,
        ),
    )
    return {
        "id": request_id,
        "case_ref": case_ref,
        "status": "submitted",
        "dispatch_provider_status": "not_configured",
    }


@router.get("/healthcare/centres")
def healthcare_centres(request: Request) -> list[dict[str, object]]:
    rows = database(request).fetch_all(
        "SELECT id, name, address, verified, metadata_json, created_at "
        "FROM healthcare_centres WHERE verified = 1 ORDER BY name"
    )
    return [dict(row) for row in rows]


@router.post("/healthcare/appointments", status_code=201)
def create_appointment(payload: AppointmentRequest, request: Request) -> dict[str, object]:
    centre = database(request).fetch_one(
        "SELECT id FROM healthcare_centres WHERE id = ? AND verified = 1",
        (payload.centre_id,),
    )
    if centre is None:
        raise HTTPException(status_code=404, detail="verified centre not found")
    reference = new_reference("APPT")
    appointment_id = f"appointment-{secrets.token_urlsafe(12)}"
    database(request).execute(
        "INSERT INTO appointments "
        "(id, reference, centre_id, citizen_id, appointment_date, appointment_time, "
        "status, reminder_state, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, 'booked', 'pending', ?)",
        (
            appointment_id,
            reference,
            payload.centre_id,
            payload.citizen_id,
            payload.appointment_date,
            payload.appointment_time,
            now(),
        ),
    )
    return {"id": appointment_id, "reference": reference, "status": "booked"}


@router.post("/education/cases", status_code=201)
def create_education_case(payload: EducationRequest, request: Request) -> dict[str, object]:
    location = database(request).fetch_one(
        "SELECT id FROM locations WHERE village = ? AND supported = 1",
        (payload.village,),
    )
    if location is None:
        raise HTTPException(status_code=400, detail="unsupported village")
    case_ref = new_reference("EDU")
    case_id = f"education-{secrets.token_urlsafe(12)}"
    private = {"description": payload.description}
    database(request).execute(
        "INSERT INTO education_cases "
        "(id, case_ref, citizen_id, village_id, category, status, private_json, created_at) "
        "VALUES (?, ?, ?, ?, ?, 'received', ?, ?)",
        (
            case_id,
            case_ref,
            payload.citizen_id,
            location["id"],
            payload.category,
            json.dumps(private),
            now(),
        ),
    )
    return {"id": case_id, "case_ref": case_ref, "status": "received"}


@router.post("/ratings", status_code=201)
def create_rating(payload: RatingRequest, request: Request) -> dict[str, object]:
    rating_id = f"rating-{secrets.token_urlsafe(12)}"
    try:
        database(request).execute(
            "INSERT INTO ratings "
            "(id, transaction_id, official_id, citizen_id, stars, comment, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                rating_id,
                payload.transaction_id,
                payload.official_id,
                payload.citizen_id,
                payload.stars,
                payload.comment,
                now(),
            ),
        )
    except Exception as error:
        raise HTTPException(status_code=409, detail="rating already exists") from error
    return {"id": rating_id, "stars": payload.stars, "status": "recorded"}


@router.post("/volunteer/assignments", status_code=201)
def create_assignment(
    payload: VolunteerRequest,
    request: Request,
    _user: dict[str, object] = Depends(require_roles("mandal_assistant")),
) -> dict[str, object]:
    assignment_id = f"assignment-{secrets.token_urlsafe(12)}"
    database(request).execute(
        "INSERT INTO volunteer_assignments "
        "(id, request_id, department, lead_user_id, official_user_id, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, 'assigned', ?)",
        (
            assignment_id,
            payload.request_id,
            payload.department,
            payload.lead_user_id,
            payload.official_user_id,
            now(),
        ),
    )
    return {"id": assignment_id, "status": "assigned"}


@router.post("/performance/weekly", status_code=201)
def create_weekly_performance(
    payload: PerformanceRequest,
    request: Request,
    _user: dict[str, object] = Depends(require_roles("mandal_assistant")),
) -> dict[str, object]:
    score = round(payload.completed / payload.due * 100, 2)
    period_id = f"period-{secrets.token_urlsafe(12)}"
    database(request).execute(
        "INSERT INTO performance_periods "
        "(id, period_start, period_end, completed, due, score, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, 'human_review_required', ?)",
        (
            period_id,
            payload.period_start,
            payload.period_end,
            payload.completed,
            payload.due,
            score,
            now(),
        ),
    )
    return {"id": period_id, "score": score, "status": "human_review_required"}


@router.get("/admin/overview")
def admin_overview(
    request: Request,
    _user: dict[str, object] = Depends(require_roles("mandal_assistant", "village_president")),
) -> dict[str, object]:
    requests_count = database(request).fetch_one("SELECT COUNT(*) AS n FROM requests")["n"]
    residents_count = database(request).fetch_one("SELECT COUNT(*) AS n FROM residents")["n"]
    emergency_count = database(request).fetch_one(
        "SELECT COUNT(*) AS n FROM emergency_requests"
    )["n"]
    return {
        "requests": requests_count,
        "residents": residents_count,
        "emergency_requests": emergency_count,
    }


@router.get("/admin/audit")
def admin_audit(
    request: Request,
    _user: dict[str, object] = Depends(require_roles("mandal_assistant")),
) -> list[dict[str, object]]:
    rows = database(request).fetch_all(
        "SELECT id, actor_id, action, entity_type, entity_id, "
        "before_json, after_json, authorization, created_at "
        "FROM audit_events ORDER BY created_at DESC LIMIT 200"
    )
    return [dict(row) for row in rows]


@router.get("/admin/integrations")
def integration_status(
    request: Request,
    _user: dict[str, object] = Depends(require_roles("mandal_assistant")),
) -> list[dict[str, object]]:
    rows = database(request).fetch_all(
        "SELECT integration_name, status, updated_at "
        "FROM integration_status ORDER BY integration_name"
    )
    return [dict(row) for row in rows]


@router.post("/ai/chat")
def ai_chat(payload: dict[str, Any]) -> dict[str, object]:
    return {
        "assistant": "automated",
        "status": "provider_unavailable",
        "fallback": "Use the local Telugu guidance or the existing token/healthcare screens.",
        "input": payload.get("message", ""),
    }
