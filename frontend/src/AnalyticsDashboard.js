import React, { useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { useNavigate } from 'react-router-dom';
import Header from './Header';
import './AnalyticsDashboard.css';

const AnalyticsDashboard = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }

    const fetchAnalytics = async () => {
      try {
        const response = await fetch('http://localhost:8000/api/symptoms/analytics', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) throw new Error('Failed to fetch analytics');
        const data = await response.json();
        setAnalytics(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [token, navigate]);

  if (loading) {
    return (
      <div>
        <Header />
        <div className="container mt-5 text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="mt-3">Loading your health analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <Header />
        <div className="container mt-5">
          <div className="alert alert-danger" role="alert">
            Error: {error}
          </div>
        </div>
      </div>
    );
  }

  if (!analytics || analytics.total_analyses === 0) {
    return (
      <div>
        <Header />
        <div className="container mt-5">
          <div className="alert alert-info" role="alert">
            No analysis data yet. Start by analyzing your symptoms!
          </div>
        </div>
      </div>
    );
  }

  // Create simple bar chart using HTML/CSS
  const maxRiskCount = Math.max(...Object.values(analytics.risk_distribution)) || 1;

  return (
    <div>
      <Header />
      <div className="container analytics-container mt-5 mb-5">
        {/* Header */}
        <div className="analytics-header mb-5">
          <h1>🏥 Health Analytics Dashboard</h1>
          <p className="text-muted">Your comprehensive health insights and trends</p>
        </div>

        {/* Key Metrics Row */}
        <div className="row mb-5">
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="metric-card">
              <div className="metric-value">{analytics.total_analyses}</div>
              <div className="metric-label">Total Analyses</div>
              <div className="metric-icon">📊</div>
            </div>
          </div>
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="metric-card">
              <div className="metric-value">{analytics.average_risk_score}</div>
              <div className="metric-label">Avg Risk Score</div>
              <div className="metric-icon">⚠️</div>
            </div>
          </div>
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="metric-card">
              <div className="metric-value">{analytics.frequent_symptoms.length}</div>
              <div className="metric-label">Unique Symptoms</div>
              <div className="metric-icon">🤒</div>
            </div>
          </div>
          <div className="col-md-3 col-sm-6 mb-3">
            <div className="metric-card">
              <div className="metric-value">
                {analytics.risk_distribution.low + analytics.risk_distribution.medium}
              </div>
              <div className="metric-label">Healthy Days</div>
              <div className="metric-icon">💚</div>
            </div>
          </div>
        </div>

        {/* Risk Distribution Chart */}
        <div className="row mb-5">
          <div className="col-md-6">
            <div className="chart-card">
              <h3>📈 Risk Distribution</h3>
              <div className="chart-container">
                {Object.entries(analytics.risk_distribution).map(([level, count]) => (
                  <div key={level} className="chart-bar-item">
                    <div className="bar-label">
                      <span className={`badge bg-${level === 'low' ? 'success' : level === 'medium' ? 'warning' : level === 'high' ? 'danger' : 'dark'}`}>
                        {level.charAt(0).toUpperCase() + level.slice(1)}
                      </span>
                    </div>
                    <div className="bar-container">
                      <div
                        className={`bar bar-${level}`}
                        style={{ width: `${(count / maxRiskCount) * 100}%` }}
                      >
                        <span className="bar-count">{count}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Risk Trend Mini Chart */}
          <div className="col-md-6">
            <div className="chart-card">
              <h3>📉 Recent Risk Trend (Last 10)</h3>
              <div className="trend-container">
                {analytics.risk_trend.slice(-10).map((entry, idx) => (
                  <div key={idx} className="trend-item">
                    <div className="trend-bar" style={{ height: `${entry.risk_score * 1.5}px` }}>
                      <span className="trend-tooltip">{entry.risk_score}</span>
                    </div>
                    <small className="trend-date">{entry.date.slice(-5)}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Frequent Symptoms */}
        <div className="row mb-5">
          <div className="col-md-12">
            <div className="chart-card">
              <h3>🤧 Top Symptoms (Last 50 Analyses)</h3>
              <div className="symptoms-list">
                {analytics.frequent_symptoms.length > 0 ? (
                  analytics.frequent_symptoms.map((item, idx) => (
                    <div key={idx} className="symptom-item">
                      <div className="symptom-name">
                        <span className="symptom-rank">#{idx + 1}</span>
                        <span className="symptom-text">{item.symptom}</span>
                      </div>
                      <div className="symptom-bar-container">
                        <div
                          className="symptom-bar"
                          style={{
                            width: `${(item.count / (analytics.frequent_symptoms[0]?.count || 1)) * 100}%`,
                          }}
                        >
                          <small>{item.count} times</small>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-muted">No symptoms recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Health Recommendations */}
        <div className="row mb-5">
          <div className="col-md-12">
            <div className="chart-card recommendation-card">
              <h3>💡 Personalized Health Recommendations</h3>
              <div className="recommendations-list">
                {analytics.health_recommendations.map((rec, idx) => (
                  <div key={idx} className="recommendation-item">
                    <div className="recommendation-icon">
                      {rec.includes('⚠️') && '⚠️'}
                      {rec.includes('💡') && '💡'}
                      {rec.includes('🫁') && '🫁'}
                      {rec.includes('✅') && '✅'}
                      {rec.includes('✨') && '✨'}
                    </div>
                    <div className="recommendation-text">{rec}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="row mb-5">
          <div className="col-md-12 text-center">
            <button
              className="btn btn-primary btn-lg me-3"
              onClick={() => navigate('/symptom-check')}
            >
              + New Symptom Analysis
            </button>
            <button
              className="btn btn-outline-secondary btn-lg"
              onClick={() => navigate('/profile')}
            >
              View Profile Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
