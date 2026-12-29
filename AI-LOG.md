# AI Log

## 1. Which tool and which model did you use?
- Tool: OpenCode Desktop
- Model: DeepSeek V4.1 Flash 1214 (Free Version)
- Hugging Face link: https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214

## 2. Which prompt helped you the most, and why?
"Hey, I want to build a small web app called PR Ready using plain HTML,CSS, and JavaScript (no frameworks, just files that run when I open index.html). Beginners in open source often write vague Pull Request descriptions and forget important stuff, so I want a simple tool that helps them fix that before they do submit. Also Give me a clean form on the left where they can type the PR title, pick the type of change (like bug fix, feature, docs), add an optional issue number, write a short summary of what they changed, and list how to test it. On the right, show a live readiness score and a quick checklist pointing out what's still missing, plus a box with clean GitHub-ready Markdown they can copy with one button. Put it in separate index.html, style.css, and script.js files and keep the code easy to read." So in the prompt itself I gave the brief description about the problem statement it was importanf though! then I explained regarding the UI-UX and what and all components and feature should be there and to structure the folders too. So this helped me to gave me the 70% website done.

## 3. When was the AI wrong? How did you find out, and what did you do?
So remaining 30% fault was here, It was wrong when It gave 100/100 for vague, one-line PR descriptions, I found that by testing it myself with basic dummy text like "Check the main page" ke short and one sentence message, So I asked OpenCode to make the checker smarter—not just checking if text exists, but checking the quality.


## 4. Which important decision did you make yourself, and why?
-Tech stack decision: I chose to build PR Ready website using plain HTML,CSS, and vanilla JavaScript instead of React or another framework so that any beginner or reviewer can run it just by opening index.html with no installs or build step.
-Quality-check decision: I decided the score should check if the PR description is actually helpful, not just filled in. Anyone can type 'updated UI' and get 100%, which doesn't really help a reviewer. 
-Tool/problem choice: I chose to solve the problem of vague Pull Request descriptions instead of something broader like general Git errors, because it is a specific problem beginners hit on their very first contribution and fits cleanly into a single-page tool.