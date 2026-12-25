import { useEffect, useState } from "react";
import "./App.css";

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(
  /\/$/,
  "",
);

async function requestJson(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  } finally {
    window.clearTimeout(timeout);
  }
}

function describeError(error) {
  if (Array.isArray(error)) {
    return error
      .map((item) => {
        const field = item.loc?.at(-1);
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join(" ");
  }
  return typeof error === "string" ? error : "The backend rejected this request.";
}

function localDateTimeNow() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function App() {
  const [foodCategories, setFoodCategories] = useState([]);
  const [foodItems, setFoodItems] = useState([]);
  const [mode, setMode] = useState("dish");
  const [foodCategory, setFoodCategory] = useState("");
  const [foodId, setFoodId] = useState("");
  const [temperature, setTemperature] = useState("");
  const [daysStored, setDaysStored] = useState("");
  const [dishName, setDishName] = useState("");
  const [dishTemperature, setDishTemperature] = useState("4");
  const [preparedAt, setPreparedAt] = useState("");
  const [hoursInDangerZone, setHoursInDangerZone] = useState("");
  const [coldStorageConfirmed, setColdStorageConfirmed] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [backendStatus, setBackendStatus] = useState("checking");

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      try {
        const [{ response: healthResponse }, optionsResult] = await Promise.all([
          requestJson(`${API_URL}/health`, {}, 5000),
          requestJson(`${API_URL}/options`, {}, 5000),
        ]);
        if (!healthResponse.ok || !optionsResult.response.ok) {
          throw new Error("Food options could not be loaded.");
        }
        if (active) {
          setFoodCategories(optionsResult.data.food_categories ?? []);
          setFoodItems(optionsResult.data.food_items ?? []);
          setBackendStatus("online");
        }
      } catch {
        if (active) setBackendStatus("offline");
      }
    }

    loadOptions();
    return () => {
      active = false;
    };
  }, []);

  async function submitAssessment(event) {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    setResult(null);
    const isDish = mode === "dish";
    const endpoint = isDish ? "/assess-dish" : "/predict";
    const preparedTime = preparedAt ? new Date(preparedAt).getTime() : null;
    const hoursSincePrepared = preparedTime === null
      ? null
      : Math.max(0, (Date.now() - preparedTime) / 3_600_000);
    const payload = isDish
      ? {
          dish_name: dishName,
          storage_temperature_c: Number(dishTemperature),
          hours_since_prepared: hoursSincePrepared,
          hours_in_danger_zone:
            hoursInDangerZone === "" ? null : Number(hoursInDangerZone),
          cold_storage_confirmed:
            coldStorageConfirmed === "" ? null : coldStorageConfirmed === "yes",
        }
      : {
          food_id: Number(foodId),
          temperature: Number(temperature),
          days_stored: Number(daysStored),
        };

    try {
      const { response, data } = await requestJson(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setResult({ error: describeError(data.detail), mode });
        return;
      }
      setResult({ ...data, mode });
      setBackendStatus("online");
    } catch (error) {
      setBackendStatus("offline");
      setResult({
        error:
          error.name === "AbortError"
            ? "The assessment timed out. Please try again."
            : "Could not connect to FoodGuard. Check the backend connection and try again.",
        mode,
      });
    } finally {
      setLoading(false);
    }
  }

  const filteredItems = foodItems.filter((item) => item.category === foodCategory);
  const resultClass = result?.mode === "dish"
    ? result.decision === "Discard" ? "critical"
      : result.decision === "Use promptly" || result.decision === "Chill now" ? "medium"
        : result.decision === "Need more information" ? "unknown" : "low"
    : (result?.risk || "unknown").toLowerCase();
  const riskName = resultClass.replaceAll(" ", "-");

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="FoodGuard home">
          <span className="brand-mark" aria-hidden="true">f</span>
          <span>foodguard<span className="brand-period">.</span></span>
        </a>
        <div className="topbar-right">
          <span className="edition-pill">KITCHEN EDITION</span>
          <span className={`status status-${backendStatus}`} role="status">
            <span aria-hidden="true" />
            {backendStatus === "checking"
              ? "Connecting"
              : backendStatus === "online"
                ? "Ready to check"
                : "Connection issue"}
          </span>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="hero-kicker"><span /> A clearer way to check what’s in your kitchen</div>
            <h1>Good food deserves<br /><em>a little certainty.</em></h1>
            <p>Clear, source linked guidance for stored food and cooked dishes, with uncertainty shown plainly.</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-leaf leaf-one">✳</div>
            <div className="art-leaf leaf-two">✳</div>
            <div className="art-card">
              <span>FRESHNESS<br />STARTS WITH<br /><strong>GOOD CARE.</strong></span>
              <span className="art-sun">✳</span>
            </div>
          </div>
          <div className="hero-stamp"><span>01</span><span>CHECK<br />WITH CARE</span></div>
        </section>

        <section className="workbench" aria-label="Food storage checker">
          <div className="form-column">
            <div className="section-intro">
              <div className="eyebrow">Start with what you have</div>
              <h2>What are we checking?</h2>
              <p>Choose a food item or tell us about a dish you made.</p>
            </div>

            <div className="mode-switch" role="tablist" aria-label="Check type">
              <button
                className={`mode-card ${mode === "dish" ? "selected" : ""}`}
                type="button"
                role="tab"
                aria-selected={mode === "dish"}
                onClick={() => { setMode("dish"); setResult(null); }}
              >
                <span className="mode-icon dish-icon" aria-hidden="true">✳</span>
                <span className="mode-copy"><strong>Cooked dish · India</strong><small>General FSSAI home guidance</small></span>
                <span className="mode-arrow" aria-hidden="true">↗</span>
              </button>
              <button
                className={`mode-card ${mode === "item" ? "selected" : ""}`}
                type="button"
                role="tab"
                aria-selected={mode === "item"}
                onClick={() => { setMode("item"); setResult(null); }}
              >
                <span className="mode-icon item-icon" aria-hidden="true">◌</span>
                <span className="mode-copy"><strong>Packaged or raw item</strong><small>USDA FoodKeeper reference</small></span>
                <span className="mode-arrow" aria-hidden="true">↗</span>
              </button>
            </div>

            <form className="check-form" onSubmit={submitAssessment}>
              {mode === "dish" ? (
                <>
                  <div className="form-heading">
                    <span className="form-number">A</span>
                    <div><h3>Tell us how it was stored</h3><p>The dish name is a label. Storage history drives this general FSSAI check.</p></div>
                  </div>
                  <div className="field">
                    <label htmlFor="dish-name">Dish name</label>
                    <input id="dish-name" value={dishName} onChange={(event) => setDishName(event.target.value)} placeholder="e.g. Sambar" maxLength="120" required />
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="dish-temperature">Current storage temperature</label>
                      <div className="input-with-unit"><input id="dish-temperature" type="number" value={dishTemperature} onChange={(event) => setDishTemperature(event.target.value)} min="-100" max="100" step="any" required /><span>°C</span></div>
                      <span className="field-hint">Use your fridge reading if chilled.</span>
                    </div>
                    <div className="field">
                      <label htmlFor="prepared-at">When was it prepared?</label>
                      <input id="prepared-at" type="datetime-local" value={preparedAt} onChange={(event) => setPreparedAt(event.target.value)} max={localDateTimeNow()} />
                      <span className="field-hint">Leave blank if unknown. FoodGuard won’t make up a use-by time.</span>
                    </div>
                  </div>
                  <div className="field-row field-row-bottom">
                    <div className="field">
                      <label htmlFor="hours-danger">Total time between 5°C and 60°C</label>
                      <div className="input-with-unit"><input id="hours-danger" type="number" value={hoursInDangerZone} onChange={(event) => setHoursInDangerZone(event.target.value)} min="0" max="8760" step="any" placeholder="Unknown" /><span>hrs</span></div>
                      <span className="field-hint">Add time from cooling, serving, and any time out of cold storage.</span>
                    </div>
                    <div className="field">
                      <label htmlFor="cold-confirm">If chilled or frozen, was it kept there continuously?</label>
                      <select id="cold-confirm" value={coldStorageConfirmed} onChange={(event) => setColdStorageConfirmed(event.target.value)}>
                        <option value="">I’m not sure / not applicable</option>
                        <option value="yes">Yes, continuously</option>
                        <option value="no">No</option>
                      </select>
                      <span className="field-hint">A current temperature reading can’t verify earlier storage.</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="form-heading">
                    <span className="form-number">B</span>
                    <div><h3>Choose a food item</h3><p>Compare conditions with item-specific storage guidance.</p></div>
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="food-category">Food category</label>
                      <select id="food-category" value={foodCategory} onChange={(event) => { setFoodCategory(event.target.value); setFoodId(""); }} required disabled={foodCategories.length === 0}>
                        <option value="">Select a category</option>
                        {foodCategories.map((category) => <option value={category} key={category}>{category}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="food">Food item</label>
                      <select id="food" value={foodId} onChange={(event) => setFoodId(event.target.value)} required disabled={!foodCategory}>
                        <option value="">Select an item</option>
                        {filteredItems.map((item) => <option value={item.id} key={item.id}>{item.display_name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="temperature">Storage temperature</label>
                      <div className="input-with-unit"><input id="temperature" type="number" value={temperature} onChange={(event) => setTemperature(event.target.value)} min="-100" max="100" step="any" placeholder="e.g. 4" required /><span>°C</span></div>
                    </div>
                    <div className="field">
                      <label htmlFor="days-stored">Time at this temperature</label>
                      <div className="input-with-unit"><input id="days-stored" type="number" value={daysStored} onChange={(event) => setDaysStored(event.target.value)} min="0" max="36500" step="any" placeholder="e.g. 2" required /><span>days</span></div>
                    </div>
                  </div>
                  <div className="quick-values" aria-label="Common temperatures">
                    <span>Quick set</span>
                    <button type="button" onClick={() => setTemperature("4")}>Fridge <b>4°C</b></button>
                    <button type="button" onClick={() => setTemperature("20")}>Room <b>20°C</b></button>
                    <button type="button" onClick={() => setTemperature("-18")}>Freezer <b>−18°C</b></button>
                  </div>
                </>
              )}

              <div className="form-footer">
                <p><span className="tiny-shield" aria-hidden="true">✓</span> No AI guesses. Your result comes from documented guidance and clear assumptions.</p>
                <button className="submit-button" type="submit" disabled={loading || (mode === "item" && foodCategories.length === 0)}>
                  <span>{loading ? "Checking…" : mode === "dish" ? "Check this dish" : foodCategories.length === 0 ? "Loading food list…" : "Check this food"}</span>
                  <span className="submit-arrow" aria-hidden="true">↗</span>
                </button>
              </div>
            </form>
          </div>

          <aside className="result-column" aria-labelledby="result-title">
            <div className="result-topline"><span className="eyebrow">Your result</span><span className="result-index">{result ? "CHECK COMPLETE" : "READY WHEN YOU ARE"}</span></div>
            <h2 id="result-title">A useful next step.</h2>
            {!result && (
              <div className="result-empty">
                <div className="empty-illustration" aria-hidden="true">
                  <span className="plate plate-back" /><span className="plate plate-front" /><span className="plate-leaf">✳</span>
                </div>
                <h3>Your check will show up here.</h3>
                <p>Share what you know. FoodGuard will explain what the guidance can—and can’t—tell you.</p>
                <div className="mini-steps"><span><b>01</b> Add details</span><i /><span><b>02</b> Get guidance</span></div>
              </div>
            )}
            {result?.error && <div className="error-card" role="alert"><span className="error-icon">!</span><div><strong>Couldn’t complete that check</strong><p>{result.error}</p></div></div>}
            {result && !result.error && (
              <div className="result-content" aria-live="polite" aria-atomic="true">
                <div className={`result-status risk-${riskName}`}>
                  <span className="risk-mark" aria-hidden="true">{(result.risk || result.decision) === "Low" || (result.risk || "").toLowerCase() === "low" ? "✓" : (result.risk || result.decision) === "Unknown" || (result.decision || "").toLowerCase().includes("information") ? "?" : "!"}</span>
                  <div><span className="risk-label">{result.mode === "dish" ? "FSSAI guidance" : "Rule-based risk"}</span><strong>{result.risk || result.decision}</strong></div>
                </div>
                {result.mode === "dish" && result.hours_remaining !== null && result.hours_remaining !== undefined && result.hours_remaining > 0 && (
                  <div className="window-card"><span className="window-icon" aria-hidden="true">◷</span><div><span>Estimated guidance window</span><strong>{result.hours_remaining < 24 ? `${Math.ceil(result.hours_remaining)} hours remaining` : `About ${Math.ceil(result.hours_remaining / 24)} days remaining`}</strong></div></div>
                )}
                <div className="result-summary">
                  <div><span>{result.mode === "dish" ? "Dish" : "Food item"}</span><strong>{result.food}</strong></div>
                  {result.mode === "item" && <div><span>Confidence</span><strong>{result.confidence}</strong></div>}
                </div>
                <div className="result-explanation"><div className="eyebrow">Why this result</div><p>{result.mode === "dish" ? result.basis : result.explanation}</p><p>{result.mode === "dish" ? result.recommendation : result.confidence_note}</p>{result.confidence_note && result.mode === "dish" && <p className="result-note">{result.confidence_note}</p>}</div>
                {result.storage_guidance && <div className="guidance-strip"><span className="guidance-spark" aria-hidden="true">✳</span><div><span>Storage guide</span><p>{result.storage_guidance}</p></div></div>}
                {result.source && <a className="source-link" href={result.source} target="_blank" rel="noreferrer">{result.mode === "dish" ? "FSSAI home guide" : "View guidance source"} <span aria-hidden="true">↗</span></a>}
                {result.secondary_source && <a className="source-link" href={result.secondary_source} target="_blank" rel="noreferrer">FSSAI food handling guidance <span aria-hidden="true">↗</span></a>}
              </div>
            )}
            <div className="result-footnote"><span className="footnote-dot" /> Guidance is not a guarantee of safety. When storage history is unknown, FoodGuard won’t invent an expiry date.</div>
          </aside>
        </section>
      </main>

      <footer className="site-footer"><a className="brand footer-brand" href="/" aria-label="FoodGuard home"><span className="brand-mark" aria-hidden="true">f</span><span>foodguard<span className="brand-period">.</span></span></a><span>Thoughtful food storage guidance</span><span>Built on public food-safety references</span></footer>
    </div>
  );
}

export default App;
