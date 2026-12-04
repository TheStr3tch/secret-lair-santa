import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { ProfileWizard } from "./components/ProfileWizard";
import { storage } from "./storage";
import type { EventSummary, ExchangeMode, ParticipantProfile } from "./types";

const exchangeModeLabel: Record<ExchangeMode, string> = {
  IN_PERSON: "In person",
  HYBRID: "Hybrid",
  MAIL: "Mail only",
};

const navigate = (path: string) => {
  window.location.hash = path;
};

const useRoute = () => {
  const [route, setRoute] = useState(window.location.hash.slice(1) || "/");
  useEffect(() => {
    const update = () => setRoute(window.location.hash.slice(1) || "/");
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" type="button" onClick={() => navigate("/")}>
          <span className="brand__sigil" aria-hidden="true">✦<svg className="brand__hat" viewBox="0 0 36 28" aria-hidden="true"><path d="M4 21 Q5 7 16 4 Q26 0 32 14 L27 17 Q23 10 21 13 L23 22Z" fill="#ba263f" stroke="#732037" strokeWidth="1.2"/><rect x="2" y="19" width="24" height="7" rx="3.5" fill="#fff6e7"/><circle cx="31" cy="15" r="4.5" fill="#fff6e7"/></svg></span>
          <span>Secret Lair Santa</span>
        </button>
      </header>
      <main>{children}</main>
      <footer>Made for the pod. Keep the draw secret. {(storage.participantToken() || storage.organizerToken()) && <button className="text-button" type="button" onClick={() => { storage.clear(); window.location.replace(window.location.pathname); }}>Sign out</button>}</footer>
    </div>
  );
}

function LoadingCard() {
  return <div className="card center-card"><p>Loading the exchange…</p></div>;
}

function ErrorCard({ message }: { message: string }) {
  return <div className="alert alert--error" role="alert">{message}</div>;
}

function Home({ summary }: { summary: EventSummary }) {
  const participantToken = storage.participantToken();
  const organizerToken = storage.organizerToken();
  if (!summary.configured || !summary.event) {
    return (
      <section className="hero center-card">
        <p className="eyebrow">A private pod gift exchange</p>
        <h1>The exchange is ready to be configured.</h1>
        <p>Set the budget, date, and participant names to generate one-time claim links.</p>
        <button className="primary-button" type="button" onClick={() => navigate("/setup")}>Set up the exchange</button>
      </section>
    );
  }

  const exchangeDate = new Date(`${summary.event.exchangeDate}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
  return (
    <section className="hero center-card">
      <p className="eyebrow">Your pod’s gift exchange</p>
      <h1>{summary.event.title}</h1>
      <p className="hero__lead">Choose something thoughtful for the person you draw—cards, accessories, sealed products, apparel, or anything Magic-related.</p>
      <div className="event-facts">
        <div><span>Gift limit</span><strong>${summary.event.budget}</strong></div>
        <div><span>Exchange date</span><strong>{exchangeDate}</strong></div>
        <div><span>Exchange format</span><strong>{exchangeModeLabel[summary.event.exchangeMode]}</strong></div>
      </div>
      <div className="button-stack">
        {participantToken && summary.event.state === "OPEN" && <button className="primary-button" type="button" onClick={() => navigate("/profile")}>Open my profile</button>}
        {participantToken && summary.event.state === "DRAWN" && <button className="primary-button" type="button" onClick={() => navigate("/recipient")}>See who I drew</button>}
        {participantToken && <button className="secondary-button" type="button" onClick={() => navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#/access/${participantToken}`)}>Copy my private access link</button>}
        {!participantToken && <p className="muted">Open the private claim link your organizer sent you to join.</p>}
        {organizerToken && <button className="secondary-button" type="button" onClick={() => navigate("/organizer")}>Organizer dashboard</button>}
      </div>
    </section>
  );
}

function ClaimPage({ participantId, claimCode }: { participantId: string; claimCode: string }) {
  const attempted = useRef(false);
  const [status, setStatus] = useState("Claiming your private spot…");
  const [error, setError] = useState("");
  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;
    api.claim(participantId, claimCode)
      .then(({ participantToken, name }) => {
        storage.saveParticipantToken(participantToken);
        setStatus(`Welcome, ${name}. Your private link is now saved on this device.`);
        window.setTimeout(() => navigate(`/access/${participantToken}`), 700);
      })
      .catch(async (caught: Error) => {
        const savedToken = storage.participantToken();
        if (savedToken) {
          try {
            const savedParticipant = await api.me(savedToken);
            if (savedParticipant.participantId === participantId) {
              setStatus(`Welcome back, ${savedParticipant.name}. Opening your saved profile…`);
              window.setTimeout(() => navigate("/profile"), 500);
              return;
            }
          } catch {
            // The saved token is stale; show the claim-link guidance below.
          }
        }
        setError(caught.message.includes("already")
          ? "This private link has already been claimed on another browser. Open your saved access link or ask the organizer to reset it."
          : caught.message);
      });
  }, [participantId, claimCode]);
  return <div className="card center-card">{error ? <ErrorCard message={error} /> : <p>{status}</p>}</div>;
}

function ParticipantAccessPage({ token, onSaved }: { token: string; onSaved: () => void }) {
  useEffect(() => {
    storage.saveParticipantToken(token);
  }, [token]);
  return <ProfileWizard token={token} onDone={onSaved} />;
}

function OrganizerAccessPage({ token }: { token: string }) {
  useEffect(() => {
    storage.saveOrganizerToken(token);
    navigate("/organizer");
  }, [token]);
  return <LoadingCard />;
}

interface ClaimLink {
  name: string;
  participantId: string;
  claimCode: string;
}

function SetupPage({ onConfigured }: { onConfigured: () => void }) {
  const [secret, setSecret] = useState("");
  const [title, setTitle] = useState("Secret Lair Santa");
  const [exchangeDate, setExchangeDate] = useState("");
  const [budget, setBudget] = useState(50);
  const [exchangeMode, setExchangeMode] = useState<ExchangeMode>("HYBRID");
  const [participants, setParticipants] = useState(["", "", "", "", "", ""]);
  const [claims, setClaims] = useState<ClaimLink[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await api.bootstrap(secret, {
        title,
        exchangeDate,
        budget,
        exchangeMode,
        participants: participants.map((name) => name.trim()).filter(Boolean),
      });
      storage.saveOrganizerToken(result.organizerToken);
      setClaims(result.claims);
      onConfigured();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create the exchange.");
    } finally {
      setSaving(false);
    }
  };

  const linkFor = ({ participantId, claimCode }: ClaimLink) =>
    `${window.location.origin}${window.location.pathname}#/claim/${encodeURIComponent(participantId)}/${encodeURIComponent(claimCode)}`;

  if (claims.length) {
    const organizerLink = `${window.location.origin}${window.location.pathname}#/organizer-access/${storage.organizerToken()}`;
    return (
      <section className="page-section">
        <p className="eyebrow">Exchange created</p>
        <h1>Send each person their private access link.</h1>
        <div className="alert alert--warning">Each link grants access to one private profile. Send it only to the intended participant and keep a secure copy.</div>
        <div className="card claim-card organizer-recovery">
          <strong>Your organizer recovery link</strong>
          <code>{organizerLink}</code>
          <button className="secondary-button" type="button" onClick={() => navigator.clipboard.writeText(organizerLink)}>Copy link</button>
        </div>
        <div className="claim-list">
          {claims.map((claim) => (
            <div className="card claim-card" key={claim.participantId}>
              <strong>{claim.name}</strong>
              <code>{linkFor(claim)}</code>
              <button className="secondary-button" type="button" onClick={() => navigator.clipboard.writeText(linkFor(claim))}>Copy link</button>
            </div>
          ))}
        </div>
        <button className="primary-button" type="button" onClick={() => navigate("/organizer")}>Open organizer dashboard</button>
      </section>
    );
  }

  return (
    <section className="page-section narrow-section">
      <p className="eyebrow">One-time setup</p>
      <h1>Create the exchange</h1>
      <form className="card form-card" onSubmit={submit}>
        <label>Exchange title<input required value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="split-fields">
          <label>Exchange date<input required type="date" value={exchangeDate} onChange={(event) => setExchangeDate(event.target.value)} /></label>
          <label>Gift limit<input required type="number" min="1" max="1000" value={budget} onChange={(event) => setBudget(Number(event.target.value))} /></label>
        </div>
        <label>Exchange format
          <select value={exchangeMode} onChange={(event) => setExchangeMode(event.target.value as ExchangeMode)}>
            <option value="IN_PERSON">In person — no mailing addresses collected</option>
            <option value="HYBRID">Hybrid — everyone provides an address</option>
            <option value="MAIL">Mail only — everyone provides an address</option>
          </select>
        </label>
        {exchangeMode !== "IN_PERSON" && <div className="privacy-note">Every participant will provide a delivery address. Only their assigned Santa receives it after the draw.</div>}
        <fieldset>
          <legend>Participants ({participants.filter((name) => name.trim()).length})</legend>
          {participants.map((name, index) => (
            <div className="participant-input" key={index}>
              <label>Player {index + 1}<input required value={name} onChange={(event) => setParticipants((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /></label>
              {participants.length > 3 && <button className="text-button danger" type="button" onClick={() => setParticipants((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>}
            </div>
          ))}
          {participants.length < 50 && <button className="secondary-button" type="button" onClick={() => setParticipants((current) => [...current, ""])}>+ Add participant</button>}
        </fieldset>
        <label>Deployment bootstrap secret<input required type="password" value={secret} onChange={(event) => setSecret(event.target.value)} /></label>
        {error && <ErrorCard message={error} />}
        <button className="primary-button" type="submit" disabled={saving}>{saving ? "Creating…" : "Create exchange"}</button>
      </form>
    </section>
  );
}

function ProfilePage({ onSaved }: { onSaved: () => void }) {
  const token = storage.participantToken();
  if (!token) return <ErrorCard message="Open your private claim link before completing a profile." />;
  return <ProfileWizard token={token} onDone={onSaved} />;
}

type Status = Awaited<ReturnType<typeof api.organizerStatus>>;

function OrganizerPage({ onDrawn }: { onDrawn: () => void }) {
  const [token, setToken] = useState(storage.organizerToken());
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [resettingId, setResettingId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [resetLink, setResetLink] = useState<{ name: string; url: string } | null>(null);
  const load = (value = token) => {
    if (!value) return;
    setError("");
    api.organizerStatus(value).then(setStatus).catch((caught: Error) => setError(caught.message));
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unlock = () => {
    storage.saveOrganizerToken(token);
    load(token);
  };
  const draw = async () => {
    if (!window.confirm("Draw names now? This cannot be rerun.")) return;
    try {
      await api.draw(token);
      await api.organizerStatus(token).then(setStatus);
      onDrawn();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to draw names.");
    }
  };
  const resetAccess = async (participantId: string, name: string) => {
    if (!window.confirm(`Reset ${name}'s private link? Their previous access link will stop working.`)) return;
    setResettingId(participantId);
    setResetLink(null);
    setError("");
    try {
      const result = await api.resetParticipantLink(token, participantId);
      const url = `${window.location.origin}${window.location.pathname}#/access/${result.participantToken}`;
      setResetLink({ name: result.name, url });
      await api.organizerStatus(token).then(setStatus);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to reset the private link.");
    } finally {
      setResettingId("");
    }
  };

  if (!status) {
    return (
      <section className="page-section narrow-section">
        <h1>Organizer dashboard</h1>
        <div className="card form-card">
          <label>Organizer token<input type="password" value={token} onChange={(event) => setToken(event.target.value)} /></label>
          {error && <ErrorCard message={error} />}
          <button className="primary-button" type="button" onClick={unlock}>Open dashboard</button>
        </div>
      </section>
    );
  }

  const completed = status.participants.filter((item) => item.completed).length;
  const ready = completed === status.participants.length;
  return (
    <section className="page-section narrow-section">
      <p className="eyebrow">Organizer view</p>
      <h1>{status.event?.title}</h1>
      <div className="privacy-note">You can see completion status, but this dashboard never returns profiles or assignments.</div>
      <div className="status-summary card"><strong>{completed} of {status.participants.length}</strong><span>profiles complete</span></div>
      <div className="participant-list">
        {status.participants.map((participant) => (
          <div className="participant-row" key={participant.participantId}>
            <span>{participant.name}</span>
            <div className="participant-actions">
              <span className={`status-pill ${participant.completed ? "status-pill--ready" : ""}`}>
                {participant.completed ? "Ready" : participant.claimed ? "In progress" : "Not claimed"}
              </span>
              <button className="text-button" type="button" disabled={Boolean(resettingId)} onClick={() => resetAccess(participant.participantId, participant.name)}>
                {resettingId === participant.participantId ? "Resetting…" : "Reset private link"}
              </button>
            </div>
          </div>
        ))}
      </div>
      {resetLink && (
        <div className="card claim-card reset-link-card">
          <strong>New private link for {resetLink.name}</strong>
          <code>{resetLink.url}</code>
          <button className="secondary-button" type="button" onClick={() => navigator.clipboard.writeText(resetLink.url)}>Copy link</button>
          <p className="muted">Copy this now. Resetting again invalidates it.</p>
        </div>
      )}
      {status.event?.state === "OPEN"
        ? <button className="primary-button" type="button" disabled={!ready} onClick={draw}>{ready ? "Draw names" : "Waiting for everyone"}</button>
        : <div className="alert alert--success">Names have been drawn. Everyone can now open their private recipient page.</div>}
      {error && <ErrorCard message={error} />}
      <div className="card form-card">
        <h2>Organizer controls</h2>
        <button className="secondary-button" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#/organizer-access/${encodeURIComponent(token)}`); setNotice("Recovery link copied. Keep it private."); }
          catch { setNotice("Unable to copy. Try again with this page focused."); }
        }}>Copy organizer recovery link</button>
        <p className="muted">Starting over permanently removes every profile, assignment and private link in this exchange.</p>
        <button className="text-button danger" type="button" disabled={deleting || Boolean(resettingId)} onClick={async () => {
          if (window.prompt("Permanently delete this exchange? Type DELETE to confirm.") !== "DELETE") return;
          setDeleting(true); setError("");
          try { await api.deleteExchange(token); storage.clear(); window.location.replace(`${window.location.pathname}#/setup`); window.location.reload(); }
          catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to delete exchange."); setDeleting(false); }
        }}>{deleting ? "Deleting…" : "Start a new exchange"}</button>
        {notice && <p role="status">{notice}</p>}
      </div>
    </section>
  );
}

const safeLink = (value?: string) => {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch { return ""; }
};

function RecipientSection({ title, children }: { title: string; children?: React.ReactNode }) {
  if (!children) return null;
  return <section className="recipient-section"><h2>{title}</h2>{children}</section>;
}

function RecipientProfile({ name, profile }: { name: string; profile: ParticipantProfile }) {
  return (
    <section className="page-section recipient-profile">
      <p className="eyebrow">You’re shopping for</p>
      <h1>{name}</h1>
      <p className="hero__lead">Use these as personal clues, not a checklist. The thoughtful surprise is still yours.</p>
      <div className="card profile-display">
        <RecipientSection title="Their Magic personality">{(profile.magicInterests ?? []).length > 0 && <div className="tag-list">{profile.magicInterests?.map(item => <span key={item}>{item}</span>)}</div>}{(profile.favoriteColors ?? []).length > 0 && <><h3>Favorite mana colors</h3><div className="tag-list">{profile.favoriteColors?.map(color => <span key={color}>{color}</span>)}</div></>}{profile.magicLove && <p>{profile.magicLove}</p>}{profile.playstyles.length > 0 && <div className="tag-list">{profile.playstyles.map((item) => <span key={item}>{item}</span>)}</div>}<h3>Favorite deck or commander</h3><p>{profile.favoriteDeck}</p></RecipientSection>
        {profile.currentDecks.some((deck) => deck.name) && <RecipientSection title="Decks they’re playing or building"><div className="deck-display">{profile.currentDecks.filter((deck) => deck.name).map((deck, index) => <div key={`${deck.name}-${index}`}><strong>{deck.name}</strong>{safeLink(deck.link) && <a href={safeLink(deck.link)} target="_blank" rel="noreferrer">Open deck list</a>}</div>)}</div></RecipientSection>}
        <RecipientSection title="Cards and wishlists">{profile.wantedSingles && <><h3>Singles or upgrades</h3><p>{profile.wantedSingles}</p></>}{profile.wishlistLinks && <><h3>Helpful links</h3><p className="pre-wrap">{profile.wishlistLinks}</p></>}{profile.surpriseSingles && <p><strong>Surprise singles:</strong> {profile.surpriseSingles}</p>}</RecipientSection>
        {(profile.resources ?? []).length > 0 && <RecipientSection title="Magic resources"><div className="deck-display">{profile.resources?.filter(resource => safeLink(resource.url)).map((resource, index) => <div key={index}><span><strong>{resource.platform}</strong>{resource.description && <p>{resource.description}</p>}</span><a href={safeLink(resource.url)} target="_blank" rel="noopener noreferrer">Open link</a></div>)}</div></RecipientSection>}
        <RecipientSection title="Gift inspiration"><div className="tag-list">{profile.giftTypes.map((item) => <span key={item}>{item}</span>)}</div>{profile.giftFocus && <p><strong>Most exciting direction:</strong> {profile.giftFocus}</p>}{profile.productPreferences && <p>{profile.productPreferences}</p>}{profile.shirtSize && <p><strong>Shirt size:</strong> {profile.shirtSize}</p>}</RecipientSection>
        <RecipientSection title="Personal clues">{profile.customGifts && <p><strong>Custom gifts:</strong> {profile.customGifts}</p>}{profile.avoid && <p><strong>Please avoid:</strong> {profile.avoid}</p>}{profile.personalClue && <blockquote>{profile.personalClue}</blockquote>}</RecipientSection>
        {profile.mailingAddress && <RecipientSection title="Where to send their gift"><address className="mailing-address"><strong>{profile.mailingAddress.recipientName}</strong><br />{profile.mailingAddress.addressLine1}<br />{profile.mailingAddress.addressLine2 && <>{profile.mailingAddress.addressLine2}<br /></>}{profile.mailingAddress.city}, {profile.mailingAddress.stateOrProvince} {profile.mailingAddress.postalCode}<br />{profile.mailingAddress.country}</address>{profile.mailingAddress.deliveryNotes && <p><strong>Delivery notes:</strong> {profile.mailingAddress.deliveryNotes}</p>}</RecipientSection>}
      </div>
    </section>
  );
}

function RecipientPage() {
  const token = storage.participantToken();
  const [recipient, setRecipient] = useState<{ name: string; profile: ParticipantProfile } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return setError("Open your private claim link first.");
    api.recipient(token).then(setRecipient).catch((caught: Error) => setError(caught.message));
  }, [token]);
  if (error) return <ErrorCard message={error} />;
  if (!recipient) return <LoadingCard />;
  return <RecipientProfile {...recipient} />;
}

export default function App() {
  const route = useRoute();
  const [summary, setSummary] = useState<EventSummary | null>(null);
  const [error, setError] = useState("");
  const refresh = () => api.event().then(setSummary).catch((caught: Error) => setError(caught.message));
  useEffect(() => { refresh(); }, []);

  const segments = route.split("/").filter(Boolean);
  let content: React.ReactNode;
  if (segments[0] === "claim" && segments.length === 3) content = <ClaimPage participantId={decodeURIComponent(segments[1])} claimCode={decodeURIComponent(segments[2])} />;
  else if (segments[0] === "access" && segments.length === 2) content = (
    <ParticipantAccessPage
      token={decodeURIComponent(segments[1])}
      onSaved={() => { refresh(); navigate("/"); }}
    />
  );
  else if (segments[0] === "organizer-access" && segments.length === 2) content = <OrganizerAccessPage token={decodeURIComponent(segments[1])} />;
  else if (route === "/setup") content = <SetupPage onConfigured={refresh} />;
  else if (route === "/profile") content = <ProfilePage onSaved={() => { refresh(); navigate("/"); }} />;
  else if (route === "/organizer") content = <OrganizerPage onDrawn={refresh} />;
  else if (route === "/recipient") content = <RecipientPage />;
  else if (error) content = <ErrorCard message={error} />;
  else if (!summary) content = <LoadingCard />;
  else content = <Home summary={summary} />;

  return <Shell>{content}</Shell>;
}
