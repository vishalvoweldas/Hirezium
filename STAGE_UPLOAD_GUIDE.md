# Hirezium — Stage Upload & Multi-Stage Candidate Progression Guide

This guide details how recruiters and administrators manage multi-stage interview workflows and execute automated batch candidate progression using Excel spreadsheets in **Hirezium**.

---

## 🎯 Overview of Multi-Stage Recruitment

When posting a job on Hirezium, recruiters can configure between **1 and 10 customizable interview/evaluation rounds** (e.g., Round 1: Online Assessment, Round 2: Technical Interview, Round 3: Cultural Fit, Round 4: Managerial Round).

Candidates begin at **Stage 1** upon submitting their application. Rather than manually moving applicants one-by-one, recruiters can export the applicant roster, evaluate candidates, and upload a single Excel (`.xlsx`) sheet to automatically advance qualifying candidates to the next round while notifying all applicants via personalized transactional emails.

```mermaid
flowchart LR
    A["Applications Received (Stage 1)"] --> B["Upload Excel Results"]
    B -->|Found in Excel| C["Stage 2"]
    B -->|Not in Excel| D["Rejected (Auto-Email)"]
    C -->|Repeat per Round| E["Final Stage Upload"]
    E -->|Passed Final Round| F["SELECTED (Placed)"]
```

---

## 🧭 Step-by-Step Workflow for Recruiters

### 1. Navigate to the Stage Management Hub

1. Log in to your **Recruiter** account.
2. In the navigation bar or sidebar, click **Dashboard** → **Applicants** (or navigate to `/dashboard/recruiter/applicants`).
3. Locate the target job opening from the list and select it.
4. Click the **"Manage Stages"** button.
5. Direct URL pattern:
   ```
   /dashboard/recruiter/applicants/[jobId]/stages
   ```

---

### 2. Inspect Stage Breakdown & Current Metrics

The top metrics panel displays real-time hiring stats for the selected job:

- **Total Stages**: Number of configured interview rounds (1 to 10).
- **Total Applications**: Total candidates who applied to this position.
- **In Pipeline**: Candidates actively being evaluated in stages.
- **Selected**: Candidates who successfully passed all rounds.
- **Rejected**: Candidates who did not advance.

Stage filter tabs allow you to view the roster of candidates currently sitting at each milestone:
- `Stage 1`, `Stage 2`, `Stage 3` ... `Stage N`
- `Selected` (Green badge)
- `Rejected` (Red badge)

---

### 3. Prepare the Excel Results File (`.xlsx`)

To progress candidates from the current round (e.g., Stage 1) to the next round (Stage 2):

1. Click on the tab corresponding to the **current active round** (e.g., **Stage 1**).
2. Download or review the list of candidates who attended the round.
3. Prepare a standard Microsoft Excel spreadsheet (`.xlsx`).

#### Spreadsheet Formatting Specifications

| Rule | Requirement |
| :--- | :--- |
| **Supported File Format** | `.xlsx` format strictly (*Note: PDF parsing is disabled in favor of structured Excel to prevent OCR and format corruption*). |
| **Email Column** | Candidate email addresses must be located in **Column A** (the first column). |
| **Header Row** | Optional. The parser automatically detects and skips header cells like `Email` or `Candidate Email`. |
| **Case Sensitivity** | Matching is completely **case-insensitive** (`John.Doe@Gmail.COM` matches `john.doe@gmail.com`). |
| **Whitespace & Duplicates** | Leading/trailing spaces are trimmed automatically; duplicate entries are deduplicated. |

#### Sample Excel Template

```
| A (Candidate Email)      | B (Candidate Name - Optional) | C (Notes - Optional) |
|--------------------------|-------------------------------|----------------------|
| sarah.connor@example.com | Sarah Connor                  | Passed with 92%      |
| alex.smith@example.com   | Alex Smith                    | Recommended          |
| priya.sharma@example.com | Priya Sharma                  | Strong system design |
```

> [!TIP]
> Columns B, C, and beyond are optional and can be used for your internal notes, candidate names, or interview scores. The system reads **Column A** to identify qualifying candidates.

---

### 4. Upload & Execute Stage Progression

1. Under the **"Upload Stage Results"** card on the active stage tab:
2. Ensure the dropdown confirms the current round you are progressing (e.g., **Stage 1**).
3. Click **"Choose File"** and attach your prepared `.xlsx` spreadsheet.
4. Click **"Upload and Update Stages"**.

---

### 5. Automated Pipeline Actions

Once uploaded, Hirezium's server performs the following automated batch actions in a single transaction:

1. **Candidates Listed in the Excel File**:
   - If current stage is `< Total Stages`: Promoted to **`Stage {N + 1}`** (e.g., Stage 1 $\rightarrow$ Stage 2).
   - If current stage is the **Final Stage**: Promoted to **`SELECTED`** (Placed), and the job's `selectedCount` counter increments.
   - **Email Sent**: Receives a congratulatory stage advancement or placement offer email.

2. **Candidates NOT Listed in the Excel File**:
   - Status updated to **`REJECTED`**.
   - **Email Sent**: Receives a respectful, automated rejection notification.

3. **Audit Summary Modal**:
   - Displays the count of candidates moved forward.
   - Displays the count of candidates rejected.
   - The interface updates automatically to reflect new stage counts.

---

## 📊 End-to-End Walkthrough Example

Consider a job with **3 Stages** and **10 Initial Applicants**:

### Initial State
- **Stage 1**: 10 candidates
- **Stage 2**: 0 candidates
- **Stage 3**: 0 candidates
- **Selected**: 0 | **Rejected**: 0

### Round 1 Evaluation (Online Assessment)
- 6 candidates cleared Round 1.
- Recruiter selects **Stage 1** tab and uploads an Excel file with the 6 emails.
- **Pipeline Update**:
  - 6 candidates moved to **Stage 2**.
  - 4 candidates updated to **Rejected**.
  - 10 automated emails dispatched.

### Round 2 Evaluation (Technical Interview)
- 3 candidates cleared Round 2.
- Recruiter selects **Stage 2** tab and uploads an Excel file with the 3 emails.
- **Pipeline Update**:
  - 3 candidates moved to **Stage 3** (Final Round).
  - 3 candidates updated to **Rejected**.
  - 6 automated emails dispatched.

### Round 3 Evaluation (Final Executive Interview)
- 2 candidates selected for hiring.
- Recruiter selects **Stage 3** tab and uploads an Excel file with the 2 emails.
- **Pipeline Update**:
  - 2 candidates updated to **SELECTED**.
  - 1 candidate updated to **Rejected**.
  - Placement metrics and company hiring counters updated automatically.
  - 3 automated emails dispatched.

---

## 🛠️ Individual Overrides & Manual Management

If a candidate was omitted by mistake or requires a rescheduled interview:
- Navigate to the **Applicants** directory for the job.
- Find the specific candidate row.
- You can manually inspect their profile, view their uploaded resume, update their notes, or adjust their status individually without re-uploading an entire spreadsheet.

---

## ❓ Troubleshooting & Common Errors

### "No valid email addresses found in the file"
- **Cause**: The parser could not find valid email formats in the first column.
- **Solution**: Open the file in Excel or Google Sheets. Ensure candidate email addresses are located in **Column A** (not Column B or C) and follow standard format (`user@domain.com`).

### "Current stage must be between 1 and X"
- **Cause**: Attempted to upload a progression file for a stage higher than the total rounds configured for this job.
- **Solution**: Check the total number of stages on the job overview card and select the appropriate stage tab.

### "PDF parsing is currently not supported"
- **Cause**: An uploaded `.pdf` file was rejected.
- **Solution**: Save or export your candidate roster as standard Microsoft Excel (`.xlsx`) format.

### Candidates not advancing despite being in the file
- **Cause**: Email mismatch or extra non-printing characters.
- **Solution**: Verify that the email in the file matches the candidate's Hirezium registered email account. The system trims whitespace and ignores case, but email aliases (e.g. `user+tag@domain.com`) must match the database record.

### Automated notification emails not received
- **Cause**: SMTP connection or credentials unconfigured in `.env`.
- **Solution**: Ensure `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, and `EMAIL_PASSWORD` are correctly configured. Check your spam/junk folder.
