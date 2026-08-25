# Research Proposal

## Causal Machine Learning for Understanding the Impact of Weather Information on Solar Power Forecasting

### 1. Motivation

Renewable integration depends on accurate solar forecasts. Operators often assume that richer numerical weather prediction (NWP) inputs *must* improve forecasts. That is a predictive claim. The decision-relevant claim is causal: **does providing advanced weather information cause lower forecast error, and under which meteorological conditions?**

### 2. Research question

> What is the causal effect of incorporating advanced weather information into renewable-energy forecasting, and does this effect vary across weather regimes and photovoltaic installations?

### 3. Related work (brief)

Solar forecasting literature emphasizes ML accuracy (tree ensembles, deep sequence models). Causal ML (meta-learners, causal forests) and classical semiparametric estimators (IPW, doubly robust) are standard in econometrics and biostatistics but rarely applied to *forecasting interventions* in energy systems. This project sits at that intersection.

### 4. Causal formulation

- **Treatment T:** advanced weather feature set available to the forecaster (irradiance components, cloud cover, clear-sky index) vs basic meteorology only.
- **Outcome Y:** absolute percentage forecast error.
- **Covariates X:** historical production, calendar effects, weather regime, site characteristics.
- **Estimands:** ATE and τ(x) = E[Y(1)−Y(0) | X=x], especially stratified by clear / cloudy / variable / extreme regimes.

**DAG (conceptual):** weather regime and historical conditions confound treatment assignment and outcomes; treatment affects forecast error.

Because true A/B assignment of weather products is rarely observed, we use a **semi-synthetic design**: real meteorology and PV power (Open-Meteo + pvlib), potential outcomes from basic vs advanced forecasters, and confounded treatment assignment with known ground-truth τ*.

### 5. Methodology

1. Build conventional forecasting baselines (RF, LightGBM, XGBoost, LSTM).
2. Construct the causal dataset (Y(0), Y(1), T, X).
3. Classical estimators: regression adjustment, propensity scores, IPW, doubly robust.
4. Causal ML: S-/T-/X-learners and Causal Forests for HTE.
5. Statistical validation: bootstrap CIs, overlap diagnostics, placebo tests, sensitivity to unobserved confounding, temporal PEHE vs ground truth.

### 6. Expected contribution

A reproducible prototype showing that **the value of advanced weather is heterogeneous** — largest under variable cloudiness — with estimator recovery metrics against known τ*. The accompanying React application makes ATE/HTE and robustness inspectable for stakeholders.

### 7. Limitations and future work

- Semi-synthetic T is not an operational A/B trial.
- Spatial resolution and NWP latency are abstracted.
- Future: plant-level SCADA + operational forecast products; policy learning for when to buy high-resolution weather.
