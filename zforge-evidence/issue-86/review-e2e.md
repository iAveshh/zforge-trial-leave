# End to end checks, issue-86

Run against the app at http://127.0.0.1:3000, starting with no requests.

1. Pass. Person 1, 2027-01-13: morning 201, then afternoon 201, 0.5 days each.
2. Pass. Person 2, 2027-01-13: afternoon 201, then morning 201.
3. Pass. Repeated morning and repeated afternoon: 400 with the overlap message.
4. Pass. Halves inside person 3's whole week and on their whole day: 400.
5. Pass. Week and whole day over person 4's morning: 400. The afternoon case was checked by the tests only.
6. Pass. Person 1 with both halves: morning, afternoon, whole day and week all 400.
7. Pass. Overlapping whole-day periods 400; a declined half blocks nothing (201); other people block nothing.
8. Pass. Form: 303, 303, then 400 for the same half. API: 201, then 400 for the same half.
9. Pass. README.md and docs/api.md state the exception (read from the files).

Pages: review-e2e-1.png (list), review-e2e-2.png (calendar, each person once per day). The Approve and Decline names were checked in the HTML of GET / as the manager.
