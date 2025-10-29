import os
import pickle
import numpy as np
import pandas as pd
from flask import Flask, request, jsonify
from neurokit2.ecg import ecg_findpeaks
from neurokit2.complexity import entropy_sample
from neurokit2.signal import signal_detrend, signal_filter 
import wfdb
# --- UPDATED IMPORTS ---
from biosppy.signals import ecg as biosppy_ecg
from biosppy.signals import ppg as biosppy_ppg 
from typing import List, Dict

app = Flask(__name__)

# --- CONFIGURATION ---
SAMPLING_RATE_HR = 125 # Standard sampling rate for many PPG/ECG wearables
SAMPLING_RATE_ACC = 50 
PROJECT_ROOT = os.path.dirname(__file__)
# SET LONGER WINDOW FOR STABLE ANALYSIS
STABLE_WINDOW_SEC = 30 

# --- 1. Load Trained ML Model ---
MODEL_PATH = os.path.join(PROJECT_ROOT, 'models', 'fall_classifier.pkl')
FALL_MODEL = None
try:
    with open(MODEL_PATH, 'rb') as f:
        FALL_MODEL = pickle.load(f)
    print("INFO: Fall Detection ML Model Loaded from disk.")
except Exception:
    # This warning is expected if you haven't run train_fall_model.py yet.
    print("WARNING: ML Fall Model (fall_classifier.pkl) failed to load. Using Rule-Based Fall Logic.")


# --- 2. ADVANCED SIGNAL PROCESSING FUNCTIONS (Logic derived from MIT-BIH/BUT PPG) ---

def process_ecg_signal(signal_data: np.ndarray, rate: int) -> Dict:
    """Calculates BPM, HRV, and rhythm status using robust signal processing for ECG."""
    try:
        # --- CRITICAL SIGNAL CLEANING STEPS ---
        cleaned_signal = signal_detrend(signal_data, method="polynomial", order=3)
        cleaned_signal = signal_filter(cleaned_signal, sampling_rate=rate, highcut=35, lowcut=0.5, method='butterworth', order=2)
        cleaned_signal = (cleaned_signal - np.mean(cleaned_signal)) / np.std(cleaned_signal)
        
        if len(cleaned_signal) < rate * 10:
             raise ValueError("Signal too short for stable peak detection (less than 10 seconds).")
        
        # --- ROBUST PEAK DETECTION using BioSPPy (Pan-Tompkins) ---
        output = biosppy_ecg.ecg(signal=cleaned_signal, sampling_rate=rate, show=False)
        r_peaks_indices = output[2] 
        
        if r_peaks_indices is None or len(r_peaks_indices) < 2:
            return {"bpm": 0, "rhythm_status": "No Peaks Detected", "note": "Peak detection failed with Pan-Tompkins."}

        # Calculate R-R Intervals and subsequent metrics
        r_r_intervals_samples = np.diff(r_peaks_indices)
        r_r_intervals = r_r_intervals_samples / rate * 1000 
        mean_hr = 60000 / np.mean(r_r_intervals) if np.mean(r_r_intervals) else 0
        hrv_complexity = entropy_sample(r_r_intervals)[0] 

        rhythm_status = "Normal Sinus Rhythm"
        if mean_hr > 120 or mean_hr < 40:
            rhythm_status = "CRITICAL TACHYCARDIA/BRADYCARDIA"
        elif hrv_complexity > 1.5:
             rhythm_status = "Irregular Rhythm Detected (Low Complexity)"

        return {
            "bpm": round(mean_hr, 1),
            "hrv_complexity": round(hrv_complexity, 4),
            "rhythm_status": rhythm_status
        }
    except Exception as e:
        return {"error": f"HR Processing (ECG) Failed: {type(e).__name__}: {str(e)}"}


def process_ppg_signal(signal_data: np.ndarray, rate: int) -> Dict:
    """Calculates pulse rate and variability using robust signal processing for PPG."""
    try:
        # --- CRITICAL SIGNAL CLEANING STEPS ---
        cleaned_signal = signal_detrend(signal_data, method="polynomial", order=3)
        
        # 1. PPG-Specific Filter: Lower bandpass filter (0.5Hz to 4Hz) for pulse rate
        cleaned_signal = signal_filter(cleaned_signal, sampling_rate=rate, highcut=4, lowcut=0.5, method='butterworth', order=2)
        
        # 2. Standardize
        cleaned_signal = (cleaned_signal - np.mean(cleaned_signal)) / np.std(cleaned_signal)
        
        if len(cleaned_signal) < rate * 10:
             raise ValueError("Signal too short for stable peak detection (less than 10 seconds).")
        
        # --- ROBUST PEAK DETECTION using BioSPPy (PPG Analysis) ---
        output = biosppy_ppg.ppg(signal=cleaned_signal, sampling_rate=rate, show=False)
        pulse_peak_indices = output[2] 
        
        if pulse_peak_indices is None or len(pulse_peak_indices) < 2:
            return {"pulse_rate": 0, "status": "No Peaks Detected", "note": "PPG peak detection failed."}

        # Calculate Pulse-to-Pulse Intervals (PPI)
        ppi_samples = np.diff(pulse_peak_indices)
        ppi_intervals = ppi_samples / rate * 1000 
        
        # Calculate Pulse Rate (BPM equivalent)
        mean_pr = 60000 / np.mean(ppi_intervals) if np.mean(ppi_intervals) else 0
        
        # PPG complexity is also useful
        prv_complexity = entropy_sample(ppi_intervals)[0] 

        status = "Pulse Stable"
        if mean_pr > 120 or mean_pr < 40:
            status = "PULSE RATE ANOMALY"
        
        return {
            "pulse_rate": round(mean_pr, 1),
            "prv_complexity": round(prv_complexity, 4),
            "status": status
        }
    except Exception as e:
        return {"error": f"PR Processing (PPG) Failed: {type(e).__name__}: {str(e)}"}


def analyze_accelerometer_features(data_window: List[Dict]) -> Dict:
    """Extracts features from raw ACC/Gyro data and runs ML prediction."""
    # Logic derived from SisFall data analysis (Max SVM for impact, Angle change for immobility)
    df = pd.DataFrame(data_window)
    if df.empty: return {"fall_likelihood": 0.0, "status": "No data"}
    
    accel_x, accel_y, accel_z = df['x'].values, df['y'].values, df['z'].values
    
    # Feature 1: Max Signal Vector Magnitude (Impact Strength)
    max_svm = np.max(np.sqrt(accel_x**2 + accel_y**2 + accel_z**2))
    
    # Feature 2: Angle change STD (Proxy for Post-Fall Immobility)
    angle_change = np.std(df['y'].values) 
    
    if FALL_MODEL:
        # Predict using the loaded ML model
        features = np.array([[max_svm, angle_change]])
        fall_likelihood = FALL_MODEL.predict_proba(features)[0][1]
        status = "ML Prediction"
    else:
        # Rule-Based Fallback (if ML model is missing/failed to load)
        fall_likelihood = 0.98 if max_svm > 3.5 and angle_change < 0.5 else 0.05
        status = "Rule-Based Fallback"

    return {
        "fall_likelihood": round(fall_likelihood, 4), 
        "max_svm": round(max_svm, 2),
        "angle_change": round(angle_change, 4),
        "status": status
    }


# --- 3. DEBUGGING AND FILE INTEGRATION ENDPOINTS ---

@app.route('/api/v1/debug_physionet', methods=['GET'])
def debug_dataset_ingestion():
    """
    Tests loading complex biomedical files to confirm structure is correct.
    (Used for offline training/validation processes)
    """
    results = {}
    
    # --- A. BUT PPG Dataset Test (TARGETING ECG FALLBACK) ---
    but_ecg_path = os.path.join(PROJECT_ROOT, 'data', 'but_ppg', '103001_ECG') # Target 103001_ECG for guaranteed result

    try:
        # Load the clean ECG file from the BUT PPG folder
        but_record_ecg = wfdb.rdrecord(but_ecg_path)
        ecg_signal_raw = but_record_ecg.p_signal[:but_record_ecg.fs * STABLE_WINDOW_SEC, 0]
        ecg_signal = np.ravel(ecg_signal_raw).astype(np.float64)

        analysis_result = process_ecg_signal(ecg_signal, but_record_ecg.fs)
        
        results['but_ppg_analysis'] = {
            "load_status": "Success (Forced ECG Analysis)",
            "signals": but_record_ecg.sig_name,
            "analysis_type": "ECG (Fallback)",
            "analysis": analysis_result
        }
    except Exception as e:
         results['but_ppg_analysis'] = {"load_status": f"FAIL: Final ECG Fallback failed: {type(e).__name__}: {str(e)}"}


    # --- B. MIT-BIH Dataset Test (Unchanged, using ECG analysis) ---
    # File: 101.dat and 101.hea
    mit_bih_path = os.path.join(PROJECT_ROOT, 'data', 'mit_bih', '101')
    try:
        mit_bih_record = wfdb.rdrecord(mit_bih_path)
        # MIT-BIH 101 has two channels (MLII and V1). We choose the first one (index 0) for MLII.
        mit_signal_raw = mit_bih_record.p_signal[:mit_bih_record.fs * STABLE_WINDOW_SEC, 0]
        mit_signal = np.ravel(mit_signal_raw).astype(np.float64)
        
        results['mit_bih_101'] = {
            "load_status": "Success",
            "signals": mit_bih_record.sig_name,
            "sampling_rate": mit_bih_record.fs,
            "analysis": process_ecg_signal(mit_signal, mit_bih_record.fs) # <--- USING ECG PROCESSING FUNCTION
        }
    except Exception as e:
        results['mit_bih_101'] = {"load_status": f"FAIL: {type(e).__name__}: {str(e)}"}

    return jsonify(results), 200


# --- 4. LIVE MOBILE APP ENDPOINTS ---

@app.route('/api/v1/analyze_signals', methods=['POST'])
def handle_sensor_analysis():
    """Receives raw data from the mobile app for analysis and prediction."""
    try:
        data = request.json
        # Mobile app sends raw lists of data
        ecg_ppg_signal = data.get('ecg_ppg_signal', []) 
        acc_gyro_data = data.get('acc_gyro_data', [])
        results = {}
        
        if ecg_ppg_signal:
            # Prepare data for robust processing
            ecg_ppg_array = np.ravel(np.array(ecg_ppg_signal)).astype(np.float64)
            # Process the signal assuming SAMPLING_RATE_HR (125 Hz)
            # Determine if this is ECG or PPG data based on metadata in a real app,
            # but here we use the ECG processor for generic cardiac data.
            results['heart_analysis'] = process_ecg_signal(ecg_ppg_array, SAMPLING_RATE_HR)
            
        if acc_gyro_data:
            # Analyze features for fall detection
            results['fall_analysis'] = analyze_accelerometer_features(acc_gyro_data)
            
        return jsonify(results), 200
        
    except Exception as e:
        app.logger.error(f"Global analysis error: {e}")
        return jsonify({"status": "error", "message": "Server Processing Error"}), 400


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
