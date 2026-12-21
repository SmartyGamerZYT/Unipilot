import os
import re
import json
from datetime import datetime
from flask import Flask, redirect, request, jsonify, session
from backend.app.core.config import settings

from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

sia = SentimentIntensityAnalyzer()

# Enhance VADER lexicon with student-specific emotional contexts
STUDENT_LEXICON_UPDATES = {
    'overwhelmed': -2.8,
    'burnout': -3.2,
    'burned out': -3.2,
    'exhausted': -2.5,
    'drained': -2.2,
    'failing': -2.9,
    'hopeless': -3.4,
    'panicking': -3.1,
    'imposter': -2.4,
    'procrastinating': -1.8,
    'deadline': -1.4,
    'sleep deprived': -2.6,
    'insomnia': -2.7,
    'giving up': -3.5,
    'give up': -3.2,
    'end it all': -4.0,
    'want to die': -4.0,
    'kill myself': -4.0,
    'suicidal': -4.0,
    'relieved': 2.4,
    'supported': 2.6,
    'thriving': 3.2,
    'grounded': 2.2,
    'mindful': 2.1,
    'resilient': 2.8,
    'refreshed': 2.5
}
sia.lexicon.update(STUDENT_LEXICON_UPDATES)

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('HEALTH_MONITOR_SECRET') or settings.SECRET_KEY
app.config['SESSION_COOKIE_NAME'] = 'unipilot_health_monitor'
app.config['SESSION_COOKIE_PATH'] = '/api/health-monitor'

# Domain-specific taxonomy for student stress, cognitive distortions & coping
TAXONOMY = {
    'academic_pressure': {
        'label': 'Academic Overload & Performance',
        'severity_weight': 1.2,
        'keywords': [
            'exam', 'exams', 'test', 'tests', 'grade', 'grades', 'gpa', 'fail', 'failing',
            'failure', 'deadline', 'deadlines', 'assignment', 'assignments', 'homework',
            'studying', 'study', 'professor', 'professors', 'coursework', 'backlog',
            'thesis', 'dissertation', 'project', 'overload', 'behind', 'flunk', 'curved',
            'semester', 'midterm', 'finals', 'quizzes', 'syllabus'
        ]
    },
    'sleep_fatigue': {
        'label': 'Sleep Disruption & Somatic Fatigue',
        'severity_weight': 1.3,
        'keywords': [
            'insomnia', 'sleepless', 'exhausted', 'exhaustion', 'fatigue', 'tired', 'drowsy',
            'nightmare', 'nightmares', 'waking up', 'cant sleep', "can't sleep", 'sleep deprived',
            'burnout', 'burned out', 'drained', 'low energy', 'headache', 'headaches', 'migraine',
            'no energy', 'lethargic', 'all nighter', 'all-nighter', 'sleepy'
        ]
    },
    'social_isolation': {
        'label': 'Social Disconnection & Loneliness',
        'severity_weight': 1.25,
        'keywords': [
            'lonely', 'loneliness', 'alone', 'isolated', 'isolation', 'nobody', 'disconnected',
            'left out', 'friendless', 'alienated', 'outcast', 'misunderstood', 'withdrawal',
            'no friends', 'distanced', 'nobody cares', 'unsupported', 'ignored', 'invisible'
        ]
    },
    'distress_anxiety': {
        'label': 'Emotional Distress & Acute Tension',
        'severity_weight': 1.4,
        'keywords': [
            'panic', 'panicking', 'panic attack', 'heart racing', 'shaking', 'trembling',
            'crying', 'cried', 'terrified', 'dread', 'doom', 'helpless', 'worthless',
            'hopeless', 'despair', 'nervous', 'breakdown', 'spiraling', 'chest pain',
            'hyperventilating', 'anxious', 'anxiety', 'freaking out', 'paralyzed', 'sobbing'
        ]
    },
    'positive_coping': {
        'label': 'Protective Factors & Coping Mechanisms',
        'severity_weight': -1.2, # Negative weight reduces risk
        'keywords': [
            'hopeful', 'grateful', 'gratitude', 'therapy', 'therapist', 'counselor',
            'exercise', 'exercising', 'gym', 'workout', 'friend', 'friends', 'family',
            'supportive', 'meditation', 'meditating', 'breathing', 'calm', 'improving',
            'progress', 'better', 'resilient', 'optimism', 'hobby', 'hobbies', 'walk',
            'walking', 'relaxing', 'slept well', 'proud', 'accomplished', 'confidence'
        ]
    },
    'crisis_indicators': {
        'label': 'Safety & Crisis Signals',
        'severity_weight': 4.0,
        'keywords': [
            'suicide', 'suicidal', 'kill myself', 'end it all', 'want to die', 'wanna die',
            'self harm', 'self-harm', 'cutting', 'hurt myself', 'hurting myself',
            'no reason to live', 'better off dead', 'giving up completely', 'cant go on',
            'give up completely'
        ]
    }
}

def analyze_text_nlp(text):
    """Performs deep sentiment, distress index, and taxonomy keyword matching."""
    if not text or not text.strip():
        return {
            'compound': 0.0,
            'pos': 0.0,
            'neu': 1.0,
            'neg': 0.0,
            'distress_index': 0.0,
            'sentiment_label': 'Neutral',
            'detected_categories': [],
            'crisis_flag': False,
            'matched_keywords_count': 0
        }
    
    clean_text = text.lower()
    scores = sia.polarity_scores(text)
    
    # Keyword taxonomy extraction
    detected_cats = []
    total_stress_signal = 0.0
    crisis_flag = False
    total_matches = 0
    
    # Word token set
    words = re.findall(r"\b[\w'-]+\b", clean_text)
    words_set = set(words)
    
    for cat_key, cat_data in TAXONOMY.items():
        matched_words = []
        for kw in cat_data['keywords']:
            if ' ' in kw or '-' in kw:
                if kw in clean_text:
                    matched_words.append(kw)
            else:
                if kw in words_set:
                    matched_words.append(kw)
        
        if matched_words:
            unique_matches = list(set(matched_words))
            total_matches += len(unique_matches)
            if cat_key == 'crisis_indicators':
                crisis_flag = True
                
            intensity = len(unique_matches) * cat_data['severity_weight']
            total_stress_signal += intensity
            
            detected_cats.append({
                'category_key': cat_key,
                'label': cat_data['label'],
                'matched_words': unique_matches,
                'match_count': len(unique_matches),
                'is_positive': cat_data['severity_weight'] < 0,
                'is_crisis': cat_key == 'crisis_indicators'
            })
            
    # Calculate integrated linguistic Distress Index (0 to 100)
    compound = scores['compound']
    neg_ratio = scores['neg']
    pos_ratio = scores['pos']
    
    # Base distress from VADER (0 to 60)
    base_distress = max(0.0, (-compound * 30.0) + (neg_ratio * 40.0) - (pos_ratio * 15.0))
    # Keyword adjustment (0 to 40)
    keyword_distress = max(0.0, min(40.0, total_stress_signal * 5.0))
    
    distress_index = max(0.0, min(100.0, base_distress + keyword_distress))
    
    # If crisis flag is triggered, ensure high priority safety indicators
    if crisis_flag:
        distress_index = max(85.0, distress_index)
        compound = min(-0.6, compound)
        sentiment_label = 'Crisis / Elevated Distress'
    elif compound >= 0.35:
        sentiment_label = 'Positive / Encouraging'
    elif compound <= -0.35:
        sentiment_label = 'Negative / Distressed'
    elif compound < -0.05:
        sentiment_label = 'Mildly Strained'
    elif compound > 0.05:
        sentiment_label = 'Mildly Optimistic'
    else:
        sentiment_label = 'Neutral'
        
    return {
        'compound': round(compound, 3),
        'pos': round(scores['pos'], 3),
        'neu': round(scores['neu'], 3),
        'neg': round(scores['neg'], 3),
        'distress_index': round(distress_index, 1),
        'sentiment_label': sentiment_label,
        'detected_categories': detected_cats,
        'crisis_flag': crisis_flag,
        'matched_keywords_count': total_matches
    }

def calculate_screener_scores(screeners_data):
    """
    Evaluates PHQ-9, GAD-7, and PSS-10 standardized clinical questionnaires.
    """
    # PHQ-9 (0-27)
    phq_answers = screeners_data.get('phq9', [0]*9)
    phq_score = sum(int(x) for x in phq_answers)
    phq_item9_flag = int(phq_answers[8]) > 0 if len(phq_answers) > 8 else False
    
    if phq_score <= 4:
        phq_severity = 'Minimal or None'
        phq_tier = 'low'
    elif phq_score <= 9:
        phq_severity = 'Mild Depression'
        phq_tier = 'mild'
    elif phq_score <= 14:
        phq_severity = 'Moderate Depression'
        phq_tier = 'moderate'
    elif phq_score <= 19:
        phq_severity = 'Moderately Severe Depression'
        phq_tier = 'mod_severe'
    else:
        phq_severity = 'Severe Depression'
        phq_tier = 'severe'
        
    # GAD-7 (0-21)
    gad_answers = screeners_data.get('gad7', [0]*7)
    gad_score = sum(int(x) for x in gad_answers)
    
    if gad_score <= 4:
        gad_severity = 'Minimal Anxiety'
        gad_tier = 'low'
    elif gad_score <= 9:
        gad_severity = 'Mild Anxiety'
        gad_tier = 'mild'
    elif gad_score <= 14:
        gad_severity = 'Moderate Anxiety'
        gad_tier = 'moderate'
    else:
        gad_severity = 'Severe Anxiety'
        gad_tier = 'severe'
        
    # PSS-10 (0-40) with reverse scoring on items 4, 5, 7, 8 (indices 3, 4, 6, 7)
    pss_raw = screeners_data.get('pss10', [0]*10)
    reverse_indices = {3, 4, 6, 7}
    pss_score = 0
    for idx, val in enumerate(pss_raw):
        val_int = int(val)
        if idx in reverse_indices:
            pss_score += (4 - val_int)
        else:
            pss_score += val_int
            
    if pss_score <= 13:
        pss_severity = 'Low Perceived Stress'
        pss_tier = 'low'
    elif pss_score <= 26:
        pss_severity = 'Moderate Perceived Stress'
        pss_tier = 'moderate'
    else:
        pss_severity = 'High Perceived Stress'
        pss_tier = 'high'
        
    # Role-Specific Screener Module Evaluation (6 questions, 0-3 scale, max 18)
    profile_role = screeners_data.get('profile_role', 'student')
    role_answers = screeners_data.get('role_screener', [0]*6)
    role_score = sum(int(x) for x in role_answers) if role_answers else 0
    role_max = max(1, len(role_answers) * 3) if role_answers else 18
    role_norm = (role_score / float(role_max)) * 100.0

    ROLE_LABELS = {
        'student': 'Student Academic & Exam Stress Index',
        'teacher': 'Educator Burnout & Secondary Trauma Screener',
        'doctor': 'Medical Shift & Compassion Strain Index',
        'counselor': 'Vicarious Trauma & Caseload Overwhelm Assessment',
        'parent': 'Parental Caregiver & Family Balance Scale',
        'administrator': 'Executive Strain & Leadership Load Screener',
        'other': 'General Life Stress & Well-Being Inventory'
    }
    role_label = ROLE_LABELS.get(profile_role, 'Role-Specific Assessment')

    if role_score <= 3:
        role_severity = 'Minimal Role Strain'
        role_tier = 'low'
    elif role_score <= 8:
        role_severity = 'Mild Role Stress'
        role_tier = 'mild'
    elif role_score <= 13:
        role_severity = 'Moderate Role Strain'
        role_tier = 'moderate'
    else:
        role_severity = 'Severe Role Strain / High Burnout'
        role_tier = 'severe'

    # Standardized normalized screener risk percentage (0 to 100)
    phq_norm = (phq_score / 27.0) * 100.0
    gad_norm = (gad_score / 21.0) * 100.0
    pss_norm = (pss_score / 40.0) * 100.0

    if 'role_screener' in screeners_data and len(screeners_data['role_screener']) > 0:
        # Integrated 4-vector clinical score: PHQ-9 (30%), GAD-7 (25%), PSS-10 (20%), Role Assessment (25%)
        screener_risk = (phq_norm * 0.30) + (gad_norm * 0.25) + (pss_norm * 0.20) + (role_norm * 0.25)
    else:
        # Standard 3-vector score: PHQ-9 (40%), GAD-7 (35%), PSS-10 (25%)
        screener_risk = (phq_norm * 0.40) + (gad_norm * 0.35) + (pss_norm * 0.25)

    return {
        'profile_role': profile_role,
        'phq9': {
            'score': phq_score,
            'max': 27,
            'severity': phq_severity,
            'tier': phq_tier,
            'item9_safety_flag': phq_item9_flag,
            'normalized': round(phq_norm, 1)
        },
        'gad7': {
            'score': gad_score,
            'max': 21,
            'severity': gad_severity,
            'tier': gad_tier,
            'normalized': round(gad_norm, 1)
        },
        'pss10': {
            'score': pss_score,
            'max': 40,
            'severity': pss_severity,
            'tier': pss_tier,
            'normalized': round(pss_norm, 1)
        },
        'role_screener': {
            'role': profile_role,
            'label': role_label,
            'score': role_score,
            'max': role_max,
            'severity': role_severity,
            'tier': role_tier,
            'normalized': round(role_norm, 1)
        },
        'screener_risk': round(screener_risk, 1)
    }

def process_facial_affect(facial_data):
    """
    Computes valence, arousal, negative affect intensity, and volatility from webcam FER metrics.
    """
    if not facial_data:
        return {
            'dominant_emotion': 'neutral',
            'valence': 0.0,
            'negative_affect': 0.0,
            'positive_affect': 0.0,
            'facial_risk': 10.0, # Baseline calm default
            'samples_count': 0,
            'emotion_breakdown': {
                'happy': 0.0, 'neutral': 1.0, 'sad': 0.0, 'angry': 0.0,
                'fearful': 0.0, 'disgusted': 0.0, 'surprised': 0.0
            }
        }
        
    breakdown = facial_data.get('emotion_breakdown', {})
    happy = float(breakdown.get('happy', 0.0))
    neutral = float(breakdown.get('neutral', 0.0))
    sad = float(breakdown.get('sad', 0.0))
    angry = float(breakdown.get('angry', 0.0))
    fearful = float(breakdown.get('fearful', 0.0))
    disgusted = float(breakdown.get('disgusted', 0.0))
    surprised = float(breakdown.get('surprised', 0.0))
    
    # Emotional Valence: +1 (Maximum Positive) to -1 (Maximum Negative)
    positive_affect = happy + (0.3 * surprised)
    negative_affect = (sad * 0.35) + (fearful * 0.30) + (angry * 0.20) + (disgusted * 0.15)
    valence = positive_affect - negative_affect
    valence = max(-1.0, min(1.0, valence))
    
    # Facial distress risk score (0 to 100)
    # High sad/fear/angry increases distress; happy provides resilience buffering
    raw_facial_risk = (negative_affect * 100.0) * (1.0 - (0.45 * happy))
    facial_risk = max(0.0, min(100.0, raw_facial_risk))
    
    # Find dominant emotion
    emotions_map = {
        'happy': happy, 'neutral': neutral, 'sad': sad, 'angry': angry,
        'fearful': fearful, 'disgusted': disgusted, 'surprised': surprised
    }
    dominant_emotion = max(emotions_map.items(), key=lambda x: x[1])[0]
    
    return {
        'dominant_emotion': dominant_emotion,
        'valence': round(valence, 3),
        'negative_affect': round(negative_affect * 100.0, 1),
        'positive_affect': round(positive_affect * 100.0, 1),
        'facial_risk': round(facial_risk, 1),
        'samples_count': facial_data.get('samples_count', 0),
        'emotion_breakdown': {k: round(v, 3) for k, v in breakdown.items()}
    }

def generate_recommendations(wellness_score, screeners_res, nlp_res, facial_res):
    """
    Generates personalized, compassionate, evidence-based supportive wellness recommendations.
    """
    recs = []
    
    # 1. Immediate Crisis / Safety Guardrail
    if nlp_res.get('crisis_flag') or screeners_res['phq9']['item9_safety_flag']:
        recs.append({
            'priority': 'URGENT',
            'type': 'safety',
            'icon': 'phone-call',
            'title': 'Confidential Immediate Crisis Support Available',
            'description': 'If you or someone you know is feeling hopeless or having thoughts of self-harm, please connect immediately with a caring professional. You are not alone.',
            'action_label': 'Connect to 988 Lifeline (Call or Text 988)',
            'action_link': 'tel:988'
        })
        
    # 2. Breathing / Anxiety de-escalation
    if screeners_res['gad7']['score'] >= 8 or facial_res['emotion_breakdown'].get('fearful', 0) > 0.2 or facial_res['emotion_breakdown'].get('angry', 0) > 0.2:
        recs.append({
            'priority': 'HIGH',
            'type': 'relaxation',
            'icon': 'activity',
            'title': 'Calm the Vagus Nerve: 4-7-8 Rhythmic Breathing',
            'description': 'Your anxiety or physiological tension signals are elevated. Practice 4 cycles of 4-7-8 breathing to activate parasympathetic de-escalation.',
            'action_label': 'Launch Interactive Breathing Circle',
            'action_target': 'grounding-tab'
        })
        
    # 3. Sleep & Fatigue interventions
    has_sleep_issue = any(c['category_key'] == 'sleep_fatigue' for c in nlp_res.get('detected_categories', []))
    if has_sleep_issue or screeners_res['pss10']['score'] >= 20:
        recs.append({
            'priority': 'MEDIUM',
            'type': 'sleep',
            'icon': 'moon',
            'title': 'Sleep Hygiene & Digital Sunset Protocol',
            'description': 'Somatic fatigue or sleep disruption was detected in your reflections. Set a digital sunset 45 minutes before sleep and avoid high-stress academic tasks in bed.',
            'action_label': 'View Sleep Optimization Guide',
            'action_target': 'sleep-guide'
        })
        
    # 4. Academic Pressure & Timeboxing
    has_academic_stress = any(c['category_key'] == 'academic_pressure' for c in nlp_res.get('detected_categories', []))
    if has_academic_stress:
        recs.append({
            'priority': 'MEDIUM',
            'type': 'academic',
            'icon': 'clock',
            'title': 'Pomodoro Time-Boxing & Cognitive De-Cluttering',
            'description': 'Academic overwhelm can cause paralysis. Break study blocks into 25-minute sprints followed by 5-minute movement breaks.',
            'action_label': 'Academic Pacing Strategy',
            'action_target': 'academic-tips'
        })
        
    # 5. Social connection & therapy support
    if screeners_res['phq9']['score'] >= 10 or screeners_res['pss10']['score'] >= 24 or any(c['category_key'] == 'social_isolation' for c in nlp_res.get('detected_categories', [])):
        recs.append({
            'priority': 'MEDIUM',
            'type': 'social',
            'icon': 'users',
            'title': 'Reach Out to Campus Counseling or a Trusted Peer',
            'description': 'Carrying prolonged stress alone compounds exhaustion. Scheduling a confidential drop-in consultation with campus wellness services is a great proactive step.',
            'action_label': 'Find Campus Wellness Support',
            'action_target': 'campus-support'
        })
        
    # 6. General Wellness / Positive Reinforcement
    if wellness_score >= 70:
        recs.append({
            'priority': 'LOW',
            'type': 'resilience',
            'icon': 'smile',
            'title': 'Maintain Your Positive Equilibrium & Routine',
            'description': 'Your multimodal signals reflect healthy coping and balanced emotional valence. Continue protecting your boundaries and celebrating micro-victories!',
            'action_label': 'Daily Mindful Reflection',
            'action_target': 'mindfulness'
        })
        
    return recs

def perform_triangulation(screeners_data, nlp_data, facial_data):
    """
    Synthesizes clinical questionnaires, NLP sentiment/keywords, and webcam FER
    into a holistic 0-100 student wellness score and discrepancy analysis.
    """
    screeners_res = calculate_screener_scores(screeners_data)
    nlp_res = analyze_text_nlp(nlp_data.get('journal_text', ''))
    facial_res = process_facial_affect(facial_data)
    
    screener_risk = screeners_res['screener_risk']
    nlp_risk = nlp_res['distress_index']
    facial_risk = facial_res['facial_risk']
    
    # Multimodal Weighted Composite Risk Score (0-100)
    # Weights: Clinical Screeners (45%), NLP Reflection (30%), Facial Emotion (25%)
    composite_risk = (screener_risk * 0.45) + (nlp_risk * 0.30) + (facial_risk * 0.25)
    composite_risk = max(0.0, min(100.0, composite_risk))
    
    # Holistic Student Wellness Score (0 to 100, where 100 is optimal thriving)
    wellness_score = round(max(0.0, min(100.0, 100.0 - composite_risk)), 1)
    
    # Wellness Tier Classification
    if wellness_score >= 80:
        tier_label = 'Optimal / Thriving'
        tier_code = 'thriving'
        tier_color = '#10b981' # Emerald green
        tier_desc = 'High emotional stability, low clinical distress, positive affect balance.'
    elif wellness_score >= 65:
        tier_label = 'Resilient / Stable'
        tier_code = 'resilient'
        tier_color = '#06b6d4' # Cyan
        tier_desc = 'Manageable stress levels with adequate coping capacity and constructive outlook.'
    elif wellness_score >= 50:
        tier_label = 'Mild Strain / Watchful'
        tier_code = 'mild_strain'
        tier_color = '#f59e0b' # Amber
        tier_desc = 'Emerging academic or somatic fatigue detected. Recommended self-care pacing.'
    elif wellness_score >= 35:
        tier_label = 'Moderate Risk / Elevated Concern'
        tier_code = 'moderate_risk'
        tier_color = '#f97316' # Orange
        tier_desc = 'Multiple stress indicators active across screeners, text reflections, or facial cues.'
    else:
        tier_label = 'High Distress / Support Recommended'
        tier_code = 'high_distress'
        tier_color = '#ef4444' # Crimson red
        tier_desc = 'Pronounced multi-modal distress detected. Supportive professional outreach advised.'
        
    # Triangulation Consistency & Masking Analysis
    # Compares self-report vs facial vs text
    screener_level = 'high' if screener_risk > 50 else ('medium' if screener_risk > 25 else 'low')
    nlp_level = 'high' if nlp_risk > 50 else ('medium' if nlp_risk > 25 else 'low')
    facial_level = 'high' if facial_risk > 50 else ('medium' if facial_risk > 25 else 'low')
    
    triangulation_insights = []
    
    # Check for "Masked Distress" (Low self-report, but high facial or NLP distress)
    if screener_risk < 30 and (facial_risk > 45 or nlp_risk > 45):
        consistency_status = 'Masked / Minimizing Distress Signal'
        consistency_type = 'divergent_masked'
        triangulation_insights.append(
            "Self-reported questionnaire scores were low, but physiological facial tension and text sentiments show elevated distress signals. The student might be downplaying struggles or experiencing subconscious somatic fatigue."
        )
    # Check for "High Expressive Tension" (High facial tension with low screener/text)
    elif facial_risk > 50 and screener_risk < 35 and nlp_risk < 35:
        consistency_status = 'Expressive / Somatic Tension'
        consistency_type = 'divergent_facial'
        triangulation_insights.append(
            "Webcam facial affect reflected persistent brow furrows or fatigue tension, though self-report questionnaires remained neutral. Consider ergonomic strain or subtle test anxiety."
        )
    # Check for "Resilient Reframing" (High screener score but high positive text and facial affect)
    elif screener_risk > 45 and (facial_res['positive_affect'] > 40 or nlp_res['compound'] > 0.3):
        consistency_status = 'Active Coping / High Resilience'
        consistency_type = 'resilient_coping'
        triangulation_insights.append(
            "While clinical questionnaire items indicated situational stress, high positive facial valence and constructive coping language indicate proactive resilience."
        )
    # Concordant Distress
    elif screener_risk > 45 and (nlp_risk > 40 or facial_risk > 40):
        consistency_status = 'Concordant Elevated Distress'
        consistency_type = 'concordant_distressed'
        triangulation_insights.append(
            "All three modalities (clinical questionnaires, text sentiment, and real-time facial expressions) consistently demonstrate elevated strain."
        )
    # Concordant Calm
    else:
        consistency_status = 'Concordant Balanced / Stable'
        consistency_type = 'concordant_stable'
        triangulation_insights.append(
            "All modalities align harmoniously with balanced affect, positive sentiment, and low screener severity."
        )
        
    # Radar Chart 5-Dimension Sub-Vectors (all 0 to 100)
    radar_dimensions = {
        'Depressive Symptoms (PHQ-9)': screeners_res['phq9']['normalized'],
        'Anxiety & Tension (GAD-7)': screeners_res['gad7']['normalized'],
        'Perceived Life Stress (PSS-10)': screeners_res['pss10']['normalized'],
        'Linguistic Distress (NLP)': round(nlp_risk, 1),
        'Facial Affect Tension (FER)': round(facial_risk, 1)
    }
    
    # Generate recommendations
    recommendations = generate_recommendations(wellness_score, screeners_res, nlp_res, facial_res)
    
    return {
        'wellness_score': wellness_score,
        'tier': {
            'label': tier_label,
            'code': tier_code,
            'color': tier_color,
            'description': tier_desc
        },
        'components': {
            'screener_risk': round(screener_risk, 1),
            'nlp_risk': round(nlp_risk, 1),
            'facial_risk': round(facial_risk, 1)
        },
        'screeners': screeners_res,
        'nlp': nlp_res,
        'facial': facial_res,
        'consistency': {
            'status': consistency_status,
            'type': consistency_type,
            'insights': triangulation_insights
        },
        'radar_dimensions': radar_dimensions,
        'recommendations': recommendations,
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'disclaimer': 'Facial emotion analysis and linguistic sentiment are supportive wellness indicators and do NOT constitute a clinical medical or psychiatric diagnosis.'
    }

def generate_clinical_assistant_response(query, screener_data=None, profile_role='student', history=None):
    """
    Intelligent response generator for Clinical Assistant chatbot.
    Explains scores, identifies weak areas, answers assessment questions,
    compares benchmarks, and provides personalized recommendations.
    """
    clean_q = (query or '').strip().lower()
    screeners_res = calculate_screener_scores(screener_data or {})
    role = screener_data.get('profile_role', profile_role) if screener_data else profile_role
    
    # 1. Safety & Crisis Detection
    CRISIS_KEYWORDS = ['suicide', 'kill myself', 'end it all', 'want to die', 'self harm', 'hurt myself', 'giving up']
    if any(kw in clean_q for kw in CRISIS_KEYWORDS) or screeners_res['phq9']['item9_safety_flag']:
        return {
            'reply': (
                "🚨 **Immediate Support & Safety Net**\n\n"
                "If you or someone you know is feeling overwhelmed, hopeless, or having thoughts of self-harm, please know that you are not alone and support is available immediately:\n\n"
                "• **988 Suicide & Crisis Lifeline**: Call or text **988** (Available 24/7, Free & Confidential)\n"
                "• **Crisis Text Line**: Text **HOME to 741741**\n"
                "• **Campus & Emergency Services**: Contact your local university mental health helpline or dial 911.\n\n"
                "Please reach out to a trusted professional or family member right away."
            ),
            'intent': 'crisis_safety',
            'suggested_actions': [
                {'label': '📞 Call 988 Lifeline', 'action': 'tel:988'},
                {'label': '🫁 Open Grounding Exercises', 'action': 'tab:grounding'}
            ]
        }

    # 2. Score Explanation Query
    if any(k in clean_q for k in ['explain', 'score', 'scores', 'meaning', 'phq', 'gad', 'pss', 'result', 'results', 'what does']):
        phq = screeners_res['phq9']
        gad = screeners_res['gad7']
        pss = screeners_res['pss10']
        role_sc = screeners_res['role_screener']
        
        reply = (
            f"📋 **Clinical Screener Results & Score Breakdown**\n\n"
            f"Here is an in-depth clinical explanation of your current screening scores for your active profile (**{role.upper()}**):\n\n"
            f"1. **PHQ-9 Depression Score**: **{phq['score']} / 27** ({phq['severity']})\n"
            f"   • *Clinical Range*: 0-4 Minimal, 5-9 Mild, 10-14 Moderate, 15-19 Mod. Severe, 20-27 Severe.\n"
            f"   • *Normalized Risk*: {phq['normalized']}%\n\n"
            f"2. **GAD-7 Anxiety Score**: **{gad['score']} / 21** ({gad['severity']})\n"
            f"   • *Clinical Range*: 0-4 Minimal, 5-9 Mild, 10-14 Moderate, 15-21 Severe.\n"
            f"   • *Normalized Risk*: {gad['normalized']}%\n\n"
            f"3. **PSS-10 Perceived Stress**: **{pss['score']} / 40** ({pss['severity']})\n"
            f"   • *Clinical Range*: 0-13 Low, 14-26 Moderate, 27-40 High Stress.\n"
            f"   • *Normalized Risk*: {pss['normalized']}%\n\n"
            f"4. **{role_sc['label']}**: **{role_sc['score']} / {role_sc['max']}** ({role_sc['severity']})\n"
            f"   • *Normalized Risk*: {role_sc['normalized']}%\n\n"
            f"💡 **Overall Composite Clinical Risk**: **{screeners_res['screener_risk']}% Risk**.\n"
            f"Your responses indicate **{phq['severity']}** and **{gad['severity']}**."
        )
        return {
            'reply': reply,
            'intent': 'explain_scores',
            'suggested_actions': [
                {'label': '🎯 View Weak Areas', 'query': 'What are my weak areas?'},
                {'label': '🌿 Get Coping Plan', 'query': 'Give me personalized recommendations'}
            ]
        }

    # 3. Weak Areas & Risk Identification Query
    if any(k in clean_q for k in ['weak', 'weakness', 'weaknesses', 'struggling', 'risk', 'risks', 'concern', 'concerns', 'problem', 'high']):
        phq = screeners_res['phq9']
        gad = screeners_res['gad7']
        pss = screeners_res['pss10']
        role_sc = screeners_res['role_screener']

        domains = [
            {'name': 'Depressive Symptoms (PHQ-9)', 'score': phq['score'], 'max': 27, 'norm': phq['normalized'], 'severity': phq['severity']},
            {'name': 'Anxiety & Tension (GAD-7)', 'score': gad['score'], 'max': 21, 'norm': gad['normalized'], 'severity': gad['severity']},
            {'name': 'Perceived Life Stress (PSS-10)', 'score': pss['score'], 'max': 40, 'norm': pss['normalized'], 'severity': pss['severity']},
            {'name': role_sc['label'], 'score': role_sc['score'], 'max': role_sc['max'], 'norm': role_sc['normalized'], 'severity': role_sc['severity']}
        ]
        domains_sorted = sorted(domains, key=lambda x: x['norm'], reverse=True)
        weak_areas = [d for d in domains_sorted if d['norm'] >= 30.0]
        strengths = [d for d in domains_sorted if d['norm'] < 30.0]

        reply = "🔍 **Weak Areas & High Strain Analysis**\n\n"
        if weak_areas:
            reply += "Based on your clinical screening responses, the following areas show **elevated strain or vulnerability**:\n\n"
            for wa in weak_areas:
                reply += f"⚠️ **{wa['name']}**: **{wa['score']} / {wa['max']}** ({wa['norm']}% Risk - *{wa['severity']}*)\n"
            reply += "\n"
        else:
            reply += "🌟 **Great News!** None of your clinical screener domains exceed high-risk thresholds. All scores are currently within low/minimal strain ranges.\n\n"

        if strengths:
            reply += "💪 **Your Current Psychological Strengths & Protections**:\n"
            for st in strengths:
                reply += f"✓ **{st['name']}**: Low strain ({st['norm']}% Risk - *{st['severity']}*)\n"

        reply += f"\n💡 **Primary Action Focus**: We recommend targeting **{domains_sorted[0]['name']}**."
        return {
            'reply': reply,
            'intent': 'identify_weaknesses',
            'weak_areas': weak_areas,
            'suggested_actions': [
                {'label': '🌿 Get Recommendations', 'query': 'How can I improve my weak areas?'},
                {'label': '📊 Compare with Benchmarks', 'query': 'How do I compare with others?'}
            ]
        }

    # 4. Personalized Improvement Recommendations
    if any(k in clean_q for k in ['recommend', 'recommendation', 'recommendations', 'improve', 'coping', 'help', 'tips', 'advice', 'action']):
        phq = screeners_res['phq9']
        gad = screeners_res['gad7']
        role_sc = screeners_res['role_screener']

        reply = f"🌿 **Personalized Action Plan for {role.capitalize()} Profile**\n\n"
        reply += "Here are targeted, evidence-based self-care and coping strategies based on your screening results:\n\n"

        if gad['score'] >= 8:
            reply += "1. **Autonomic Nervus Regulation (Anxiety Relief)**\n"
            reply += "   • Practice 4-7-8 parasympathetic breathing (Inhale 4s, Hold 7s, Exhale 8s) to down-regulate racing heart rate.\n"
            reply += "   • Use the 5-4-3-2-1 sensory grounding exercise during acute anxious moments.\n\n"

        if phq['score'] >= 8:
            reply += "2. **Behavioral Activation & Micro-Goals**\n"
            reply += "   • Break tasks into tiny 10-minute micro-sprints to bypass low motivation.\n"
            reply += "   • Schedule a daily 15-minute sunlight walk or physical movement.\n\n"

        if role == 'student':
            reply += "3. **Academic Pacing & Exam Stress Management**\n"
            reply += "   • Use Pomodoro study timeboxing (25 min study / 5 min break).\n"
            reply += "   • Set a strict 'Digital Sunset' 45 minutes before sleep to prevent night-time study insomnia.\n\n"
        elif role == 'teacher':
            reply += "3. **Educator Boundaries & Workload Pacing**\n"
            reply += "   • Establish non-contact hours after school for grading and parent communications.\n"
            reply += "   • Utilize peer debriefing sessions with fellow educators to process classroom stress.\n\n"
        elif role == 'doctor':
            reply += "3. **Clinical Shift Recovery & Compassion Protection**\n"
            reply += "   • Implement 3-minute post-shift decompression routines before transitioning home.\n"
            reply += "   • Prioritize circadian sleep alignment following night shifts.\n\n"
        else:
            reply += "3. **Stress Resiliency & Healthy Boundaries**\n"
            reply += "   • Reserve at least 30 minutes daily for zero-pressure relaxation and personal hobbies.\n\n"

        reply += "💡 **Interactive Action**: Try out our built-in 4-7-8 breathing pacer on the Grounding tab!"
        return {
            'reply': reply,
            'intent': 'personalized_recommendations',
            'suggested_actions': [
                {'label': '🫁 Start Breathing Pacer', 'action': 'tab:grounding'},
                {'label': '📋 Retake Screener', 'action': 'tab:screeners'}
            ]
        }

    # 5. Multi-Person / Role Comparison Query
    if any(k in clean_q for k in ['compare', 'benchmark', 'benchmarks', 'others', 'average', 'peer', 'peers', 'group']):
        ROLE_BENCHMARKS = {
            'student': {'avg_wellness': 68.5, 'burnout_rate': '34.2%', 'top_stressor': 'Exam Deadlines & Insomnia'},
            'teacher': {'avg_wellness': 64.0, 'burnout_rate': '41.5%', 'top_stressor': 'Grading Overload & Secondary Trauma'},
            'doctor': {'avg_wellness': 61.2, 'burnout_rate': '48.0%', 'top_stressor': 'Shift Fatigue & Compassion Strain'},
            'counselor': {'avg_wellness': 66.8, 'burnout_rate': '38.0%', 'top_stressor': 'Caseload Saturation & Vicarious Trauma'},
            'parent': {'avg_wellness': 71.0, 'burnout_rate': '28.5%', 'top_stressor': 'Work-Family Balance'},
            'administrator': {'avg_wellness': 65.5, 'burnout_rate': '39.2%', 'top_stressor': 'Institutional Pressure'}
        }
        bm = ROLE_BENCHMARKS.get(role, ROLE_BENCHMARKS['student'])
        user_risk = screeners_res['screener_risk']
        user_wellness = round(100.0 - user_risk, 1)

        diff = round(user_wellness - bm['avg_wellness'], 1)
        comparison_text = f"{abs(diff)} points higher than" if diff >= 0 else f"{abs(diff)} points below"

        reply = (
            f"📊 **Multi-Person & Role Benchmark Comparison**\n\n"
            f"Here is how your current screening profile compares against peer averages for **{role.upper()}**:\n\n"
            f"• **Your Estimated Wellness Score**: **{user_wellness} / 100**\n"
            f"• **{role.capitalize()} Peer Benchmark Avg**: **{bm['avg_wellness']} / 100**\n"
            f"• **Relative Position**: Your wellness index is **{comparison_text}** the benchmark average.\n"
            f"• **Group Burnout Prevalence**: {bm['burnout_rate']} of peers report elevated strain.\n"
            f"• **Top Primary Stressor**: {bm['top_stressor']}.\n\n"
            f"💡 Check out the **Role Comparison Chart** on the dashboard for side-by-side visual graphs across all 6 roles!"
        )
        return {
            'reply': reply,
            'intent': 'compare_benchmarks',
            'suggested_actions': [
                {'label': '📊 View Comparison Chart', 'action': 'tab:screeners'},
                {'label': '📋 Explain My Scores', 'query': 'Explain my scores'}
            ]
        }

    # 6. Default General / Assessment Question Assistant Response
    reply = (
        "🤖 **Clinical Assistant Here!**\n\n"
        "I am your AI mental health screening assistant. I can help you analyze your screening results, identify weak areas, and provide personalized advice.\n\n"
        "Here are a few things you can ask me:\n"
        "1. *'Explain my PHQ-9 & GAD-7 scores'*\n"
        "2. *'What are my weak areas and high risk domains?'*\n"
        "3. *'Give me personalized coping recommendations'*\n"
        "4. *'How do my scores compare with other students/teachers?'*\n\n"
        "Feel free to click any of the suggested prompt chips below!"
    )
    return {
        'reply': reply,
        'intent': 'general_help',
        'suggested_actions': [
            {'label': '📋 Explain My Scores', 'query': 'Explain my scores'},
            {'label': '🎯 Identify Weak Areas', 'query': 'What are my weak areas?'},
            {'label': '🌿 Get Recommendations', 'query': 'Give me recommendations'},
            {'label': '📊 Compare Benchmarks', 'query': 'Compare with benchmarks'}
        ]
    }

# ================= FLASK API ROUTES =================

@app.route('/')
def index():
    theme = request.args.get('theme', 'light')
    return redirect('/health-monitor/index.html?theme=' + (theme if theme in ('light', 'dark') else 'light'))

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'online',
        'app_name': 'AURA Student Wellness & Emotion Recognition System',
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/analyze-sentiment', methods=['POST'])
def api_analyze_sentiment():
    data = request.get_json() or {}
    text = data.get('text', '')
    result = analyze_text_nlp(text)
    return jsonify(result)

@app.route('/api/clinical-assistant', methods=['POST'])
def api_clinical_assistant():
    data = request.get_json() or {}
    message = data.get('message', '')
    screener_data = data.get('screener_data', {})
    profile_role = data.get('profile_role', 'student')
    history = data.get('history', [])
    
    response = generate_clinical_assistant_response(message, screener_data, profile_role, history)
    return jsonify(response)

@app.route('/api/screener-analytics', methods=['POST'])
def api_screener_analytics():
    data = request.get_json() or {}
    screener_data = data.get('screener_data', {})
    res = calculate_screener_scores(screener_data)
    role = res['profile_role']

    ROLE_BENCHMARKS = {
        'student': {'avg_wellness': 68.5, 'burnout_rate': 34.2},
        'teacher': {'avg_wellness': 64.0, 'burnout_rate': 41.5},
        'doctor': {'avg_wellness': 61.2, 'burnout_rate': 48.0},
        'counselor': {'avg_wellness': 66.8, 'burnout_rate': 38.0},
        'parent': {'avg_wellness': 71.0, 'burnout_rate': 28.5},
        'administrator': {'avg_wellness': 65.5, 'burnout_rate': 39.2}
    }

    # 1. Scores Breakdown
    scores_breakdown = {
        'phq9': {'score': res['phq9']['score'], 'max': 27, 'norm': res['phq9']['normalized'], 'severity': res['phq9']['severity']},
        'gad7': {'score': res['gad7']['score'], 'max': 21, 'norm': res['gad7']['normalized'], 'severity': res['gad7']['severity']},
        'pss10': {'score': res['pss10']['score'], 'max': 40, 'norm': res['pss10']['normalized'], 'severity': res['pss10']['severity']},
        'role': {'score': res['role_screener']['score'], 'max': res['role_screener']['max'], 'norm': res['role_screener']['normalized'], 'severity': res['role_screener']['severity'], 'label': res['role_screener']['label']}
    }

    # 2. Category Performance
    categories = [
        {'name': 'Depressive Symptoms', 'risk': res['phq9']['normalized']},
        {'name': 'Anxiety & Tension', 'risk': res['gad7']['normalized']},
        {'name': 'Perceived Life Stress', 'risk': res['pss10']['normalized']},
        {'name': 'Role-Specific Strain', 'risk': res['role_screener']['normalized']}
    ]

    # 3. Strengths & Weaknesses
    all_domains = [
        {'domain': 'Depressive Symptoms (PHQ-9)', 'norm': res['phq9']['normalized'], 'severity': res['phq9']['severity']},
        {'domain': 'Anxiety & Tension (GAD-7)', 'norm': res['gad7']['normalized'], 'severity': res['gad7']['severity']},
        {'domain': 'Perceived Life Stress (PSS-10)', 'norm': res['pss10']['normalized'], 'severity': res['pss10']['severity']},
        {'domain': res['role_screener']['label'], 'norm': res['role_screener']['normalized'], 'severity': res['role_screener']['severity']}
    ]
    weaknesses = [d for d in all_domains if d['norm'] >= 30.0]
    strengths = [d for d in all_domains if d['norm'] < 30.0]

    # 4. Multi-person comparison dataset
    user_wellness = round(100.0 - res['screener_risk'], 1)
    multi_person_comp = {
        'user_wellness': user_wellness,
        'user_role': role,
        'benchmarks': ROLE_BENCHMARKS
    }

    return jsonify({
        'screener_risk': res['screener_risk'],
        'wellness_score': user_wellness,
        'scores_breakdown': scores_breakdown,
        'category_performance': categories,
        'strengths': strengths,
        'weaknesses': weaknesses,
        'multi_person_comparison': multi_person_comp,
        'history': session.get('wellness_history', [])
    })

@app.route('/api/triangulate', methods=['POST'])
def api_triangulate():
    data = request.get_json() or {}
    screeners_data = data.get('screeners', {})
    nlp_data = data.get('nlp', {})
    facial_data = data.get('facial', {})
    
    result = perform_triangulation(screeners_data, nlp_data, facial_data)
    
    # Auto snapshot into session history (max 20)
    history_entry = {
        'timestamp': result['timestamp'],
        'wellness_score': result['wellness_score'],
        'tier': result['tier']['label'],
        'role': screeners_data.get('profile_role', 'student'),
        'consistency': result['consistency']['status'],
        'screener_risk': result['components']['screener_risk'],
        'nlp_risk': result['components']['nlp_risk'],
        'facial_risk': result['components']['facial_risk']
    }
    session['wellness_history'] = [history_entry, *session.get('wellness_history', [])][:5]
        
    return jsonify(result)

@app.route('/api/history', methods=['GET', 'POST'])
def api_history():
    if request.method == 'POST':
        data = request.get_json() or {}
        if data and 'wellness_score' in data:
            history = [data, *session.get('wellness_history', [])][:5]
            session['wellness_history'] = history
            return jsonify({'status': 'saved', 'history_count': len(history)})
    return jsonify({'history': session.get('wellness_history', [])})

@app.route('/api/role-benchmarks', methods=['GET'])
def api_role_benchmarks():
    ROLE_BENCHMARKS = {
        'student': {'avg_wellness': 68.5, 'burnout_rate': '34.2%', 'top_stressor': 'Exam Deadlines & Insomnia', 'primary_need': 'Timeboxing & Vagus Nerve Pacing'},
        'teacher': {'avg_wellness': 64.0, 'burnout_rate': '41.5%', 'top_stressor': 'Grading Overload & Secondary Trauma', 'primary_need': 'Boundaries & Workload Pacing'},
        'doctor': {'avg_wellness': 61.2, 'burnout_rate': '48.0%', 'top_stressor': 'Shift Fatigue & Compassion Strain', 'primary_need': 'Sleep Recovery & Peer Debriefing'},
        'counselor': {'avg_wellness': 66.8, 'burnout_rate': '38.0%', 'top_stressor': 'Caseload Saturation & Vicarious Trauma', 'primary_need': 'De-escalation & Supervision'},
        'parent': {'avg_wellness': 71.0, 'burnout_rate': '28.5%', 'top_stressor': 'Work-Family Balance & Caregiver Strain', 'primary_need': 'Respite & Micro-breaks'},
        'administrator': {'avg_wellness': 65.5, 'burnout_rate': '39.2%', 'top_stressor': 'Institutional Pressure & Crisis Mgmt', 'primary_need': 'Strategic Delegation'}
    }
    return jsonify({'benchmarks': ROLE_BENCHMARKS})

@app.route('/api/export-report', methods=['POST'])
def api_export_report():
    data = request.get_json() or {}
    report = {
        'title': 'AURA Multimodal Student Wellness & Mental Health Report',
        'generated_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'assessment': data,
        'system': 'AURA AI Student Health Platform v2.5'
    }
# Classroom Study Monitoring Sessions Memory Store
@app.route('/api/classroom/session', methods=['POST'])
def api_classroom_session():
    data = request.get_json() or {}
    session_data = {
        'id': len(session.get('classroom_history', [])) + 1,
        'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'duration_seconds': data.get('duration_seconds', 0),
        'focused_seconds': data.get('focused_seconds', 0),
        'phone_seconds': data.get('phone_seconds', 0),
        'looking_away_seconds': data.get('looking_away_seconds', 0),
        'absent_seconds': data.get('absent_seconds', 0),
        'focus_score': data.get('focus_score', 100),
        'phone_incidents': data.get('phone_incidents', 0),
        'events': data.get('events', [])
    }
    session_data['id'] = len(session.get('classroom_history', [])) + 1
    summary = {key: value for key, value in session_data.items() if key != 'events'}
    session['classroom_history'] = [summary, *session.get('classroom_history', [])][:5]
    return jsonify({'status': 'success', 'session': session_data})

@app.route('/api/classroom/history', methods=['GET'])
def api_classroom_history():
    history = session.get('classroom_history', [])
    return jsonify({'sessions': history, 'count': len(history)})


if __name__ == '__main__':
    print("=================================================================")
    print("  AURA: Multimodal Student Wellness & FER Platform running on")
    print("  http://127.0.0.1:5005")
    print("=================================================================")
    app.run(host='127.0.0.1', port=5005, debug=False)

