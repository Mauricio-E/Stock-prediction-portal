// src/components/dashboard/Dashboard.jsx
import { useEffect, useState } from "react";
import axiosInstance from "../../axiosInstance";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSpinner } from "@fortawesome/free-solid-svg-icons";

const Dashboard = () => {
  const [ticker, setTicker] = useState("AAPL");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // URLs de gráficos
  const [plot, setPlot] = useState(null);                 // cierre
  const [ma100, setMa100] = useState(null);               // 100 DMA
  const [ma200, setMa200] = useState(null);               // 200 DMA
  const [plotPrediction, setPlotPrediction] = useState(null); // Final Prediction
  const [plotPredVsReal, setPlotPredVsReal] = useState(null); // Real vs Predicho

  // valores
  const [prediction, setPrediction] = useState(null);
  const [lastClose, setLastClose] = useState(null);

  // métricas
  const [mse, setMse] = useState(null);
  const [rmse, setRMSE] = useState(null);
  const [r2, setR2] = useState(null);
  const [mae, setMAE] = useState(null); // opcional (si backend la envía)

  useEffect(() => {
    (async () => {
      try {
        const resp = await axiosInstance.get("/protected-view/");
        console.log("Auth ok:", resp.data);
      } catch (err) {
        console.error("Error auth/ping:", err);
      }
    })();
  }, []);

  // Devuelve el primer valor no-nulo entre varias claves posibles
  const pick = (data, ...keysOrIndex) => {
    for (const k of keysOrIndex) {
      if (typeof k === "number" && Array.isArray(data?.plots)) {
        const v = data.plots[k];
        if (v) return v;
      } else if (typeof k === "string" && data && k in data && data[k]) {
        return data[k];
      }
    }
    return null;
  };

  // Si path ya es absoluto (http/https/data:), lo retorna tal cual.
  // Si es relativo, lo compone con VITE_BACKEND_ROOT (si está definida).
  const toAbsoluteUrl = (maybeUrl) => {
    if (!maybeUrl) return null;
    const s = String(maybeUrl);
    if (/^(https?:)?\/\//i.test(s) || s.startsWith("data:")) return s;

    const root = import.meta.env.VITE_BACKEND_ROOT || "";
    if (!root) return s;

    const cleanRoot = root.endsWith("/") ? root.slice(0, -1) : root;
    const cleanPath = s.startsWith("/") ? s : `/${s}`;
    return `${cleanRoot}${cleanPath}`;
  };

  const withCacheBust = (url) =>
    url ? `${url}${url.includes("?") ? "&" : "?"}_=${Date.now()}` : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const cleaned = ticker.trim().toUpperCase();
    if (!cleaned) {
      setError("Please enter a ticker symbol.");
      return;
    }

    // limpiar imágenes/valores/métricas previos
    setPlot(null);
    setMa100(null);
    setMa200(null);
    setPlotPrediction(null);
    setPlotPredVsReal(null);
    setPrediction(null);
    setLastClose(null);
    setMse(null);
    setRMSE(null);
    setR2(null);
    setMAE(null);

    setLoading(true);
    try {
      const resp = await axiosInstance.post("/predict/", { ticker: cleaned });
      const data = resp?.data || {};
      console.log("Predict response:", data);

      if (data?.error) {
        setError(data.error);
        return;
      }

      // ----- URLs principales (acepta múltiples claves) -----
      const pRaw = pick(data, "plot", "plot_close", 0);
      const m1Raw = pick(data, "ma100", "plot_dma100", "plot_100_dma", 1);
      const m2Raw = pick(data, "ma200", "plot_dma200", "plot_200_dma", 2);

      // ----- Final Prediction & Real vs Predicho -----
      const predRaw = pick(data, "plot_prediction", "final_prediction");
      const predVsRealRaw = pick(data, "pred_vs_real");

      // Normalizar a URL absoluta y agregar cache busting
      const pAbs = withCacheBust(toAbsoluteUrl(pRaw));
      const m1Abs = withCacheBust(toAbsoluteUrl(m1Raw));
      const m2Abs = withCacheBust(toAbsoluteUrl(m2Raw));
      const predAbs = withCacheBust(toAbsoluteUrl(predRaw));
      const predVsRealAbs = withCacheBust(toAbsoluteUrl(predVsRealRaw));

      setPlot(pAbs);
      setMa100(m1Abs);
      setMa200(m2Abs);
      setPlotPrediction(predAbs);
      setPlotPredVsReal(predVsRealAbs);

      // valores numéricos
      if (typeof data?.prediction !== "undefined") setPrediction(data.prediction);
      if (typeof data?.last_close !== "undefined") setLastClose(data.last_close);

      // ====== MÉTRICAS (como en tu captura) ======
      if (typeof data?.mse !== "undefined") setMse(data.mse);
      if (typeof data?.rmse !== "undefined") setRMSE(data.rmse);
      if (typeof data?.r2 !== "undefined") setR2(data.r2);
      if (typeof data?.mae !== "undefined") setMAE(data.mae); // opcional

      // (Ejemplo “como la imagen” de construir URL manual con root)
      const backendRoot = import.meta.env.VITE_BACKEND_ROOT || "";
      const predictionUrl = predRaw
        ? `${backendRoot}${predRaw.startsWith("/") ? predRaw : "/" + predRaw}`
        : null;
      console.log("predictionUrl (manual concat):", predictionUrl);

      if (!pAbs && !m1Abs && !m2Abs && !predAbs && !predVsRealAbs) {
        setError("Prediction done, but no charts were returned.");
      }
    } catch (err) {
      console.error("API error:", err);
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.detail ||
        err?.message ||
        "There was an error making the API request.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ color: "#fff" }}>
      <div className="row">
        <div className="col-md-6 mx-auto">
          <form onSubmit={handleSubmit} aria-busy={loading}>
            <input
              type="text"
              className="form-control"
              placeholder="Enter Stock Ticker"
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              required
              name="ticker"
              id="ticker"
              disabled={loading}
            />
            {error && <small className="text-danger mt-1 d-block">{error}</small>}

            <button type="submit" className="btn btn-info mt-3" disabled={loading}>
              {loading ? (
                <span>
                  <FontAwesomeIcon icon={faSpinner} spin /> &nbsp;Predicting...
                </span>
              ) : (
                "See Prediction"
              )}
            </button>

            {/* valores */}
            {(prediction !== null || lastClose !== null) && (
              <div className="mt-3">
                {lastClose !== null && (
                  <div>
                    <strong>Last close:</strong> {Number(lastClose).toFixed(2)}
                  </div>
                )}
                {prediction !== null && (
                  <div>
                    <strong>Predicted next:</strong> {Number(prediction).toFixed(2)}
                  </div>
                )}
              </div>
            )}

            {/* métricas */}
            {(mse !== null || rmse !== null || r2 !== null || mae !== null) && (
              <div className="mt-3">
                <div><strong>MSE:</strong> {mse !== null ? Number(mse).toFixed(4) : "-"}</div>
                <div><strong>RMSE:</strong> {rmse !== null ? Number(rmse).toFixed(4) : "-"}</div>
                <div><strong>R²:</strong> {r2 !== null ? Number(r2).toFixed(4) : "-"}</div>
                {mae !== null && (
                  <div><strong>MAE:</strong> {Number(mae).toFixed(4)}</div>
                )}
              </div>
            )}
          </form>
        </div>

        {/* Plots */}
        {prediction && (
          <div className="prediction mt-5">
          <div className="p-5">
            {plot && <img src={plot} alt="Closing price plot" style={{ maxWidth: "100%" }} />}
          </div>

          <div className="p-3">
            {ma100 && <img src={ma100} alt="100 DMA plot" style={{ maxWidth: "100%" }} />}
          </div>

          <div className="p-3">
            {ma200 && <img src={ma200} alt="200 DMA plot" style={{ maxWidth: "100%" }} />}
          </div>

          {/* Final Prediction */}
          <div className="p-3">
            {plotPrediction && (
              <img src={plotPrediction} alt="Final prediction plot" style={{ maxWidth: "100%" }} />
            )}
          </div>

          {/* Real vs Predicho (si lo envía el backend) */}
          <div className="p-3">
            {plotPredVsReal && (
              <img
                src={plotPredVsReal}
                alt="Real vs Predicted plot"
                style={{ maxWidth: "100%" }}
              />
            )}
          </div>
          <div className="text-light p-3">
            <h4>Model Evaluation</h4>
            <p> Mean Squared Error (MSE): {mse !== null ? Number(mse).toFixed(4) : "-"}</p>
            <p> Root Mean Squared Error (RMSE): {rmse !== null ? Number(rmse).toFixed(4) : "-"}</p>
            <p> R-squared (R²): {r2 !== null ? Number(r2).toFixed(4) : "-"}</p>
            {mae !== null && <p> Mean Absolute Error (MAE): {Number(mae).toFixed(4)}</p>}
          </div>


        </div>
        )}
        
      </div>
    </div>
  );
};

export default Dashboard;
