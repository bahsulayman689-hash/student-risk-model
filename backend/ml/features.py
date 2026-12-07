"""Single source of truth for features. Leaky / derived columns are excluded on purpose:
pass_rate, final_score_pct, needs_help_score/band, stress_level_3class are outcomes or
derived from the target, and gender/disability are excluded for fairness."""
TARGET = "at_risk"
FEATURES = {
    # name: (label, min, max, default, group)
    "age": ("Age", 16, 60, 21, "Profile"),
    "socioeconomic_deprivation_index": ("Deprivation index", 0, 10, 5, "Profile"),
    "first_generation": ("First generation", 0, 1, 0, "Profile"),
    "international_student": ("International student", 0, 1, 0, "Profile"),
    "scholarship_holder": ("Scholarship holder", 0, 1, 0, "Profile"),
    "tuition_up_to_date": ("Tuition up to date", 0, 1, 1, "Profile"),
    "admission_grade": ("Admission grade", 0, 100, 70, "Academics"),
    "prior_qualification_grade": ("Prior qualification grade", 0, 100, 70, "Academics"),
    "prior_attempts": ("Prior attempts", 0, 6, 0, "Academics"),
    "gpa_score_avg": ("Average GPA score", 0, 100, 70, "Academics"),
    "gpa_score_trend": ("GPA trend", -50, 50, 0, "Academics"),
    "first_assessment_score": ("First assessment score", 0, 100, 70, "Academics"),
    "study_hours_per_week": ("Study hours / week", 0, 50, 15, "Behaviour"),
    "study_load": ("Study load", 0, 40, 12, "Behaviour"),
    "attendance_rate": ("Attendance %", 0, 100, 80, "Behaviour"),
    "lms_engagement_score": ("LMS engagement", 0, 100, 60, "Behaviour"),
    "lms_active_days_ratio": ("LMS active-days ratio", 0, 1, 0.5, "Behaviour"),
    "engagement_trend": ("Engagement trend", -50, 50, 0, "Behaviour"),
    "longest_inactivity_gap_days": ("Longest inactivity gap (days)", 0, 120, 7, "Behaviour"),
    "submission_lateness_days": ("Submission lateness (days)", 0, 60, 0, "Behaviour"),
    "missed_submissions_count": ("Missed submissions", 0, 20, 1, "Behaviour"),
    "stress_level_scale": ("Stress level", 0, 10, 5, "Wellbeing"),
    "anxiety_score": ("Anxiety", 0, 10, 5, "Wellbeing"),
    "depression_score": ("Depression", 0, 10, 4, "Wellbeing"),
    "burnout_score": ("Burnout", 0, 10, 5, "Wellbeing"),
    "sleep_hours_per_day": ("Sleep hours / day", 0, 12, 7, "Wellbeing"),
    "social_support_score": ("Social support", 0, 10, 6, "Wellbeing"),
    "academic_pressure_score": ("Academic pressure", 0, 10, 6, "Wellbeing"),
    "extracurricular_participation": ("Extracurricular", 0, 1, 0, "Wellbeing"),
}
FEATURE_NAMES = list(FEATURES)
