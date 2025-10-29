import numpy as np
import pandas as pd
import pickle
from sklearn.ensemble import RandomForestClassifier

# --- SIMULATION: Mimics feature extraction from SisFall ACC/Gyro data ---
def create_simulated_fall_data(n_samples=500):
    df = pd.DataFrame({
        # max_accel is the key feature for impact detection
        'max_accel': np.random.uniform(1.0, 5.0, n_samples),
        # angle_change is a feature for orientation change after impact
        'angle_change': np.random.uniform(0.1, 1.5, n_samples)
    })
    
    # Label logic: A fall is defined by high impact AND rapid orientation change/immobility.
    df['label'] = 0
    df.loc[(df['max_accel'] > 3.0) & (df['angle_change'] < 0.8), 'label'] = 1 
    return df

if __name__ == "__main__":
    data_frame = create_simulated_fall_data()
    X = data_frame[['max_accel', 'angle_change']]
    y = data_frame['label']
    
    model = RandomForestClassifier(n_estimators=100, random_state=42)
    model.fit(X, y)
    print("Fall Detection Model Trained successfully.")

    # Save the Model for the API to load
    with open('models/fall_classifier.pkl', 'wb') as f:
        pickle.dump(model, f)
    print("Model saved as models/fall_classifier.pkl.")
