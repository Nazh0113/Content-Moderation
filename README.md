# Content Moderation Ethics Simulator

IS 201 final project by **Mga Alagad ni Turing** (University of the Philippines Open University).

An interactive rule-based simulator that shows how platform policy choices affect ethical trade-offs in AI content moderation, especially for Tagalog, Taglish, and Bisaya posts that English-trained systems often misread.

**Guiding question:** How can technological decisions be modeled to demonstrate their consequences for equity, governance, and sustainability?

## Live demo

- [Home](https://nazh0113.github.io/Content-Moderation/)
- [Simulator](https://nazh0113.github.io/Content-Moderation/simulator.html)

## What it does

You configure five platform decisions:

1. **AI detection** — keyword filter, multilingual NLP, or heavy multimodal LLM  
2. **Enforcement threshold** — strict (60%), balanced (80%), or permissive (95%)  
3. **Language dataset** — English-only or localized Philippine languages  
4. **Human review** — full automation, appeals only, or pre-removal review  
5. **Data scope** — post-only analysis or behavioral/social graph (RA 10175 / Data Privacy Act themes)

The dashboard then scores five ethical indicators:

- Fairness for local languages  
- Accountability and due process  
- Environmental sustainability  
- User privacy and autonomy  
- Moderator wellbeing and safety  

You can also type or load sample posts (English, Tagalog, Taglish, Bisaya, hate/hoax) and see how the current settings classify them. Policy presets (Balanced, Full Automation, Human-Centered, Privacy-First, Safety-First) set all five decisions at once.

Styles and scripts live under `assets/` (`assets/css/site.css`, `assets/js/simulator.js`, `assets/js/content-examples.js`).

This is an **educational model**, not a real AI classifier. Scores are rule-based point weights designed to show trade-offs.

## Pages

| Page | File |
|---|---|
| Home | `index.html` |
| Simulator | `simulator.html` |
| How the Model Works | `model.html` |
| References & AI Use | `about.html` |

## Run locally

No build step. Open `index.html` in a browser, or from this folder:

```text
file:///C:/Users/baba/is201/index.html
```

## Group

- Khalil Shamir Bigtas  
- Avelino Curato  
- Maria Alena Edora  
- Nasser Guiamlod  
- Christoper Marlo Jimenez  
