import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { emptyProfile, type ParticipantProfile } from "../types";
import { ChoiceCards, Field } from "./Field";

const magicInterests = ["Favorite colors", "Creature types and typal decks", "Lore and storytelling", "Card artwork", "Planes and settings", "Legendary creatures and characters", "Deckbuilding and brewing", "Unusual mechanics", "Collecting and alternate printings", "Social interaction and game nights", "Other"];
const manaColors = ["White", "Blue", "Black", "Red", "Green", "Colorless"];

const playstyles = [
  "Big creatures and combat", "Tokens or typal decks", "Artifacts", "Spellslinger",
  "Graveyard and recursion", "Politics and table interaction", "Chaos and unusual effects",
  "Control", "Combo", "Voltron", "Value engines", "Janky or experimental decks",
];

const giftTypes = [
  "Singles or deck upgrades", "Sealed products", "Playmats", "Dice, counters, tokens, or life trackers",
  "Sleeves or deck boxes", "MTG clothing", "Artwork or decorations", "Custom or handmade items",
  "Something based on a pod joke", "Any thoughtful surprise",
];

const surpriseOptions = [
  "Surprise me with anything that fits my decks",
  "Surprise upgrades are welcome",
  "Please stick fairly closely to my wishlist",
  "I would prefer something other than singles",
];

const focusOptions = [
  "Cards for my decks", "Sealed products", "Game-night accessories", "Clothing or artwork",
  "Something customized or personal", "Completely surprise me",
];

const customOptions = [
  "Absolutely", "Yes, within reason", "I prefer officially licensed or standard products",
  "It depends—ask me anonymously first",
];

export function ProfileWizard({ token, onDone }: { token: string; onDone: () => void }) {
  const [name, setName] = useState("");
  const [profile, setProfile] = useState<ParticipantProfile>({
    ...emptyProfile,
    mailingAddress: { ...emptyProfile.mailingAddress! },
  });
  const [addressRequired, setAddressRequired] = useState(false);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.me(token)
      .then((result) => {
        setName(result.name);
        setAddressRequired(result.addressRequired);
        if (result.profile) setProfile({
          ...emptyProfile,
          ...result.profile,
          mailingAddress: {
            ...emptyProfile.mailingAddress!,
            ...result.profile.mailingAddress,
          },
        });
      })
      .catch((caught: Error) => setLoadError(caught.message))
      .finally(() => setLoading(false));
  }, [token]);

  const steps = useMemo(() => addressRequired
    ? ["Magic personality", "Decks and cards", "Gift ideas", "Delivery", "Personal clues"]
    : ["Magic personality", "Decks and cards", "Gift ideas", "Personal clues"], [addressRequired]);
  const personalStep = addressRequired ? 4 : 3;
  const progress = useMemo(() => ((step + 1) / steps.length) * 100, [step, steps.length]);
  const update = <K extends keyof ParticipantProfile>(key: K, value: ParticipantProfile[K]) =>
    setProfile((current) => ({ ...current, [key]: value }));

  const addDeck = () => update("currentDecks", [...profile.currentDecks, { name: "", link: "" }]);
  const updateDeck = (index: number, key: "name" | "link", value: string) => update(
    "currentDecks",
    profile.currentDecks.map((deck, deckIndex) => deckIndex === index ? { ...deck, [key]: value } : deck),
  );
  const removeDeck = (index: number) => update("currentDecks", profile.currentDecks.filter((_, deckIndex) => deckIndex !== index));
  const updateAddress = (key: keyof NonNullable<ParticipantProfile["mailingAddress"]>, value: string) =>
    update("mailingAddress", {
      ...emptyProfile.mailingAddress!,
      ...profile.mailingAddress,
      [key]: value,
    });

  const next = () => {
    setError("");
    if (step === 0 && (!(profile.magicInterests?.length || profile.magicLove.trim()) || !profile.favoriteDeck.trim())) {
      setError("Tell your Santa what you love about Magic and name a favorite deck or commander.");
      return;
    }
    if (step === 0 && profile.magicInterests?.includes("Favorite colors") && !profile.favoriteColors?.length) {
      setError("Choose one to three favorite colors, including Colorless if you like.");
      return;
    }
    if (step === 2 && profile.giftTypes.length === 0) {
      setError("Choose at least one kind of gift you would enjoy.");
      return;
    }
    if (addressRequired && step === 3) {
      const address = profile.mailingAddress;
      if (!address?.recipientName.trim() || !address.addressLine1.trim() || !address.city.trim() ||
          !address.stateOrProvince.trim() || !address.postalCode.trim() || !address.country.trim()) {
        setError("Enter a complete mailing address so your Santa can send your gift.");
        return;
      }
    }
    setStep((current) => Math.min(current + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await api.saveProfile(token, profile);
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="card"><p>Loading your profile…</p></div>;
  if (loadError) return (
    <div className="alert alert--error" role="alert">
      <strong>Your profile could not be loaded.</strong>
      <p>{loadError}</p>
      <p>Nothing has been changed. Reopen your private access link or ask the organizer to reset it.</p>
    </div>
  );

  return (
    <section className="wizard">
      <div className="wizard__intro">
        <p className="eyebrow">{name}&apos;s private profile</p>
        <h1>{steps[step]}</h1>
        <p>Give your Santa useful clues while leaving them room to surprise you.</p>
      </div>
      <div className="progress" aria-label={`Step ${step + 1} of ${steps.length}`}>
        <div className="progress__bar" style={{ width: `${progress}%` }} />
      </div>
      <p className="step-label">Step {step + 1} of {steps.length}</p>

      <div className="card form-card">
        {step === 0 && (
          <>
            <Field label="What parts of Magic do you love most?" hint="Colors, planes, characters, creature types, mechanics, artists, or styles." required>
              <ChoiceCards options={magicInterests} selected={profile.magicInterests ?? []} multiple onChange={(value) => setProfile(current => ({ ...current, magicInterests: value, favoriteColors: value.includes("Favorite colors") ? current.favoriteColors : [] }))} />
            </Field>
            {profile.magicInterests?.includes("Favorite colors") && <Field label="Favorite mana colors" hint="Choose up to three, including Colorless." required><ChoiceCards options={manaColors} selected={profile.favoriteColors ?? []} onChange={value => update("favoriteColors", value)} multiple maxSelections={3} manaIcons /></Field>}
            <Field label="Anything else?" hint="Favorite artists, characters, mechanics, or other details (optional)."><textarea value={profile.magicLove} onChange={(event) => update("magicLove", event.target.value)} rows={3} /></Field>
            <Field label="How would you describe your playstyle?" hint="Choose everything that feels like you.">
              <ChoiceCards options={playstyles} selected={profile.playstyles} onChange={(value) => update("playstyles", value)} multiple />
            </Field>
            <Field label="What is your favorite deck or commander right now?" hint="Tell your Santa what makes it fun for you." required>
              <textarea value={profile.favoriteDeck} onChange={(event) => update("favoriteDeck", event.target.value)} rows={4} />
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <Field label="What decks are you playing, upgrading, or building?" hint="Add as many as are useful. Deck links are optional.">
              <div className="deck-list">
                {profile.currentDecks.map((deck, index) => (
                  <div className="deck-entry" key={index}>
                    <input aria-label={`Deck ${index + 1} name`} placeholder="Commander or deck theme" value={deck.name} onChange={(event) => updateDeck(index, "name", event.target.value)} />
                    <input aria-label={`Deck ${index + 1} link`} placeholder="Deck link (optional)" inputMode="url" value={deck.link ?? ""} onChange={(event) => updateDeck(index, "link", event.target.value)} />
                    {profile.currentDecks.length > 1 && <button className="text-button danger" type="button" onClick={() => removeDeck(index)}>Remove</button>}
                  </div>
                ))}
                {profile.currentDecks.length < 10 && <button className="secondary-button" type="button" onClick={addDeck}>+ Add another deck</button>}
              </div>
            </Field>
            <Field label="Any singles or deck upgrades you’ve been looking for?">
              <textarea value={profile.wantedSingles} onChange={(event) => update("wantedSingles", event.target.value)} rows={5} />
            </Field>
            <Field label="Magic resources" hint="Add deck lists, card searches, wishlists, or power-level analyses for your Santa.">
              <div className="deck-list">
                {(profile.resources ?? []).map((resource, index) => {
                  const change = (key: keyof typeof resource, value: string) => update("resources", (profile.resources ?? []).map((item, i) => i === index ? { ...item, [key]: value } : item));
                  return <div className="deck-entry" key={index}>
                    <select aria-label={`Resource ${index + 1} platform`} value={resource.platform} onChange={(e) => change("platform", e.target.value)}>{["Archidekt", "Moxfield", "Scryfall", "Commander Salt", "ManaBox", "TCGplayer", "Other"].map(platform => <option key={platform}>{platform}</option>)}</select>
                    <input aria-label={`Resource ${index + 1} URL`} placeholder="https://…" inputMode="url" value={resource.url} onChange={(e) => change("url", e.target.value)} />
                    <input aria-label={`Resource ${index + 1} description`} placeholder="What should your Santa know? (optional)" value={resource.description} onChange={(e) => change("description", e.target.value)} />
                    <button className="text-button danger" type="button" onClick={() => update("resources", (profile.resources ?? []).filter((_, i) => i !== index))}>Remove</button>
                  </div>;
                })}
                {(profile.resources?.length ?? 0) < 10 && <button className="secondary-button" type="button" onClick={() => update("resources", [...(profile.resources ?? []), { platform: "Archidekt", url: "", description: "" }])}>+ Add Magic resource</button>}
              </div>
            </Field>
            <Field label="Additional wishlist or collection notes" hint="Existing links and notes are preserved here.">
              <textarea value={profile.wishlistLinks} onChange={(event) => update("wishlistLinks", event.target.value)} rows={3} inputMode="url" />
            </Field>
            <Field label="How do you feel about surprise singles?">
              <ChoiceCards options={surpriseOptions} selected={profile.surpriseSingles ? [profile.surpriseSingles] : []} onChange={([value]) => update("surpriseSingles", value)} />
            </Field>
          </>
        )}

        {step === 2 && (
          <>
            <Field label="Which kinds of gifts would you genuinely enjoy?" hint="Choose as many as you like. Your Santa can still give one thoughtful item." required>
              <ChoiceCards options={giftTypes} selected={profile.giftTypes} onChange={(value) => update("giftTypes", value)} multiple />
            </Field>
            <Field label="If your Santa focused on one direction, what would excite you most?">
              <ChoiceCards options={focusOptions} selected={profile.giftFocus ? [profile.giftFocus] : []} onChange={([value]) => update("giftFocus", value)} />
            </Field>
            <Field label="Any favorite—or disliked—sets, products, characters, artists, or visual styles?">
              <textarea value={profile.productPreferences} onChange={(event) => update("productPreferences", event.target.value)} rows={4} />
            </Field>
            {profile.giftTypes.includes("MTG clothing") && (
              <Field label="Shirt size">
                <input value={profile.shirtSize} onChange={(event) => update("shirtSize", event.target.value)} placeholder="Example: Men’s XL" />
              </Field>
            )}
          </>
        )}

        {addressRequired && step === 3 && (
          <>
            <div className="privacy-note">Only the participant who draws your name receives this address. It is never returned by the organizer dashboard.</div>
            <Field label="Name for delivery" required>
              <input autoComplete="name" value={profile.mailingAddress?.recipientName ?? ""} onChange={(event) => updateAddress("recipientName", event.target.value)} />
            </Field>
            <Field label="Street address" required>
              <input autoComplete="address-line1" value={profile.mailingAddress?.addressLine1 ?? ""} onChange={(event) => updateAddress("addressLine1", event.target.value)} />
            </Field>
            <Field label="Apartment, suite, or unit">
              <input autoComplete="address-line2" value={profile.mailingAddress?.addressLine2 ?? ""} onChange={(event) => updateAddress("addressLine2", event.target.value)} />
            </Field>
            <div className="split-fields">
              <Field label="City" required>
                <input autoComplete="address-level2" value={profile.mailingAddress?.city ?? ""} onChange={(event) => updateAddress("city", event.target.value)} />
              </Field>
              <Field label="State or province" required>
                <input autoComplete="address-level1" value={profile.mailingAddress?.stateOrProvince ?? ""} onChange={(event) => updateAddress("stateOrProvince", event.target.value)} />
              </Field>
            </div>
            <div className="split-fields">
              <Field label="Postal code" required>
                <input autoComplete="postal-code" value={profile.mailingAddress?.postalCode ?? ""} onChange={(event) => updateAddress("postalCode", event.target.value)} />
              </Field>
              <Field label="Country" required>
                <input autoComplete="country-name" value={profile.mailingAddress?.country ?? ""} onChange={(event) => updateAddress("country", event.target.value)} />
              </Field>
            </div>
            <Field label="Delivery notes" hint="Optional instructions that are safe to share with your Santa.">
              <textarea value={profile.mailingAddress?.deliveryNotes ?? ""} onChange={(event) => updateAddress("deliveryNotes", event.target.value)} rows={3} />
            </Field>
          </>
        )}

        {step === personalStep && (
          <>
            <Field label="Are custom, handmade, altered, or inside-joke gifts welcome?">
              <ChoiceCards options={customOptions} selected={profile.customGifts ? [profile.customGifts] : []} onChange={([value]) => update("customGifts", value)} />
            </Field>
            <Field label="Anything you already have too much of or would prefer not to receive?">
              <textarea value={profile.avoid} onChange={(event) => update("avoid", event.target.value)} rows={4} />
            </Field>
            <Field label="One final personal clue" hint="A favorite card, memorable game, collection, running pod joke, or anything that could inspire a meaningful gift.">
              <textarea value={profile.personalClue} onChange={(event) => update("personalClue", event.target.value)} rows={5} />
            </Field>
          </>
        )}
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      <div className="wizard-actions">
        {step > 0 ? <button className="secondary-button" type="button" onClick={() => setStep((current) => current - 1)}>Back</button> : <span />}
        {step < steps.length - 1
          ? <button className="primary-button" type="button" onClick={next}>Continue</button>
          : <button className="primary-button" type="button" onClick={save} disabled={saving}>{saving ? "Saving…" : "Finish my profile"}</button>}
      </div>
    </section>
  );
}
