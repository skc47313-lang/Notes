(function () {
  "use strict";
  var m = "https://bazarlink.skc47313.workers.dev",
    r = window.NB;
  if (!r) return;
  var t = function (e) {
      return document.getElementById(e);
    },
    v = function (e) {
      return String(e == null ? "" : e).replace(/[&<>"']/g, function (n) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[n];
      });
    },
    b = !1;
  function f(e) {
    if (((e = String(e || "").trim()), /^[\w-]{11}$/.test(e))) return e;
    var n;
    try {
      var o = new URL(/^https?:\/\//i.test(e) ? e : "https://" + e),
        a = o.hostname.replace(/^www\.|^m\./, "");
      if (a === "youtu.be")
        return ((n = o.pathname.match(/^\/([\w-]{11})/)), n ? n[1] : "");
      if (/(^|\.)youtube(-nocookie)?\.com$/.test(a))
        return o.searchParams.get("v") &&
          /^[\w-]{11}$/.test(o.searchParams.get("v"))
          ? o.searchParams.get("v")
          : ((n = o.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/)),
            n ? n[1] : "");
    } catch {}
    return "";
  }
  function w() {
    return String(window.NB_YT_API || m || "").replace(/\/+$/, "");
  }
  function y(e) {
    window.nbToast && window.nbToast(e, 3600);
  }
  var k =
    "#nbYt{position:fixed;inset:0;z-index:2600;overflow-y:auto;overscroll-behavior:contain;display:none;color:#3b2f2a;font-family:inherit;background:radial-gradient(120% 70% at 50% 0%,#c9bdf0 0%,#e3dcf6 38%,#f4f0fa 70%,#f8f6fb 100%)}#nbYt.open{display:block}#nbYt .yt-hd{position:sticky;top:0;z-index:3;display:flex;justify-content:center;padding:14px 14px 0;transition:padding .25s}#nbYt .yt-bar{width:100%;max-width:1180px;display:flex;align-items:center;gap:10px;padding:10px 6px 10px 6px;border-radius:999px;background:transparent;box-shadow:none;transition:all .25s}#nbYt.sc .yt-bar{max-width:900px;padding:9px 10px 9px 18px;background:#fff;box-shadow:0 6px 24px rgba(76,52,140,.14)}#nbYt .yt-logo{white-space:nowrap;flex-shrink:0;display:flex;align-items:center;gap:9px;font-weight:800;font-size:21px;letter-spacing:-.02em;color:#2f2724;margin-right:auto;border:0;background:none;cursor:pointer;padding:0}#nbYt .yt-mark{width:34px;height:34px;border-radius:11px;background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 3px 0 #4c1d95}#nbYt .yt-nl{border:0;background:none;font:600 15px inherit;font-family:inherit;color:#8a7f79;padding:8px 12px;border-radius:99px;cursor:pointer}#nbYt .yt-nl:hover{color:#3b2f2a}#nbYt .yt-cta{white-space:nowrap;border:0;font-family:inherit;font-weight:800;font-size:15px;padding:12px 22px;border-radius:999px;cursor:pointer;background:#fff;color:#2f2724;box-shadow:0 2px 10px rgba(76,52,140,.12);transition:all .25s}#nbYt.sc .yt-cta{background:#7c3aed;color:#fff}@media(max-width:480px){#nbYt .yt-logo{font-size:17px}#nbYt .yt-cta{font-size:13px;padding:10px 14px}}#nbYt .yt-x{flex-shrink:0;width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.75);color:#4b3f3a;font-size:17px;cursor:pointer}#nbYt .yt-main{max-width:760px;margin:0 auto;padding:46px 18px 70px;text-align:center}#nbYt h1{font-size:clamp(36px,7vw,62px);line-height:1.04;font-weight:800;letter-spacing:-.035em;margin:0 0 16px;color:#3a2f2a}#nbYt h1 em{font-style:normal;color:#7c3aed}#nbYt .yt-sub{font-size:clamp(16px,2.4vw,20px);color:#9a8f89;line-height:1.5;margin:0 auto 28px;max-width:560px}#nbYt .yt-card{background:#fff;border-radius:26px;box-shadow:0 18px 50px rgba(76,52,140,.16);padding:18px;text-align:left}#nbYt .yt-in{display:flex;align-items:center;gap:10px;border:2px dashed #d9d1ee;border-radius:18px;padding:6px 6px 6px 14px;background:#fbfaff}#nbYt .yt-in i.yt-ic{color:#7c3aed;font-size:24px}#nbYt .yt-in input{flex:1;min-width:0;border:0;background:none;font:600 15px inherit;font-family:inherit;color:#3b2f2a;outline:none;padding:11px 4px}#nbYt .yt-pb{border:0;border-radius:12px;background:#efeafd;color:#6d28d9;font-family:inherit;font-weight:700;font-size:13px;padding:10px 14px;cursor:pointer}#nbYt .yt-pv{display:none;gap:12px;align-items:center;margin-top:14px;padding:10px;border-radius:16px;background:#f6f3fd}#nbYt .yt-pv.on{display:flex}#nbYt .yt-pv img{width:120px;aspect-ratio:16/9;object-fit:cover;border-radius:10px;background:#ddd}#nbYt .yt-pv b{display:block;font-size:14px;line-height:1.3;color:#2f2724}#nbYt .yt-pv small{color:#8a7f79;font-size:12px}#nbYt .yt-g{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:14px}@media(min-width:640px){#nbYt .yt-g{grid-template-columns:repeat(4,1fr)}}#nbYt .yt-g label{display:block;font-size:11px;font-weight:700;color:#8a7f79;margin:0 0 4px}#nbYt .yt-g select{width:100%;border:1.5px solid #e3dcf3;border-radius:12px;padding:10px 8px;background:#fff;font:600 13px inherit;font-family:inherit;color:#3b2f2a}#nbYt .yt-go{display:block;width:100%;margin-top:16px;border:0;border-radius:18px;padding:17px;background:#7c3aed;color:#fff;font-family:inherit;font-weight:800;font-size:18px;cursor:pointer;box-shadow:0 5px 0 #4c1d95;transition:transform .1s,box-shadow .1s}#nbYt .yt-go:active{transform:translateY(4px);box-shadow:0 1px 0 #4c1d95}#nbYt .yt-go:disabled{opacity:.6;cursor:wait}#nbYt .yt-st{min-height:20px;margin-top:10px;font-size:13px;font-weight:600;color:#6d28d9;text-align:center}#nbYt .yt-st.err{color:#dc2626}#nbYt details{margin-top:12px;font-size:13px;color:#6b5f59}#nbYt summary{cursor:pointer;font-weight:700;color:#6d28d9}#nbYt textarea{width:100%;min-height:110px;margin-top:8px;border:1.5px solid #e3dcf3;border-radius:12px;padding:10px;font:500 13px inherit;font-family:inherit;color:#3b2f2a;background:#fff;resize:vertical}#nbYt .yt-ft{margin-top:22px;font-size:13px;color:#a39a94}@media(max-width:560px){#nbYt .yt-nl{display:none}#nbYt .yt-main{padding-top:30px}#nbYt .yt-pv img{width:96px}}";
  function Y() {
    if (!t("nbYt")) {
      var e = document.createElement("style");
      ((e.textContent = k), document.head.appendChild(e));
      var n = document.createElement("div");
      ((n.id = "nbYt"),
        n.setAttribute("role", "dialog"),
        n.setAttribute("aria-modal", "true"),
        n.setAttribute("aria-label", "Link to notes"));
      var o = 10;
      try {
        var a = r.profile && r.profile();
        a &&
          a.cls &&
          (o = parseInt(String(a.cls).replace("Class ", ""), 10) || 10);
      } catch {}
      var l = function (i, c) {
        return i
          .map(function (p) {
            return (
              '<option value="' +
              p[0] +
              '"' +
              (String(p[0]) === String(c) ? " selected" : "") +
              ">" +
              v(p[1]) +
              "</option>"
            );
          })
          .join("");
      };
      ((n.innerHTML =
        '<header class="yt-hd"><div class="yt-bar"><button type="button" class="yt-logo" id="ytHome" aria-label="AI Questions Maker"><span class="yt-mark"><i class="fa-solid fa-graduation-cap"></i></span>notes bazar</button><button type="button" class="yt-nl" id="ytPm">AI Questions Maker</button><button type="button" class="yt-nl" id="ytMy">My PDFs</button><button type="button" class="yt-cta" id="ytCta">Get started <span aria-hidden="true">\u2192</span></button><button type="button" class="yt-x" id="ytX" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div></header><main class="yt-main"><h1>Turn any link into <em>notes.</em></h1><p class="yt-sub">Paste a link from YouTube, a website, an article or a PDF. Bazar AI reads it and makes colourful notes you can save as a PDF and practise with a quiz.</p><div class="yt-card"><div class="yt-in"><i class="fa-solid fa-link yt-ic" aria-hidden="true"></i><input id="ytUrl" type="url" inputmode="url" autocomplete="off" placeholder="Paste any link here" aria-label="Link"><button type="button" class="yt-pb" id="ytPaste">Paste</button></div><div class="yt-pv" id="ytPv"><img id="ytTh" alt=""><div><b id="ytTi"></b><small id="ytAu"></small></div></div><div class="yt-g"><div><label for="ytCls">Class</label><select id="ytCls">' +
        l(
          [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (i) {
            return [i, "Class " + i];
          }),
          o,
        ) +
        '</select></div><div><label for="ytType">Notes type</label><select id="ytType">' +
        l(
          [
            ["short", "Short notes"],
            ["long", "Long notes"],
          ],
          "short",
        ) +
        '</select></div><div><label for="ytLang">Language</label><select id="ytLang">' +
        l(
          [
            ["English", "English"],
            ["Hindi", "\u0939\u093F\u0902\u0926\u0940"],
            ["Hinglish", "Hinglish"],
          ],
          "Hinglish",
        ) +
        '</select></div><div><label for="ytPics">Pictures</label><select id="ytPics">' +
        l(
          [
            ["1", "Add pictures"],
            ["0", "No pictures"],
          ],
          "1",
        ) +
        '</select></div></div><details id="ytMan"><summary>Link not working? Paste the text or transcript yourself</summary><textarea id="ytTx" placeholder="YouTube: open the video, tap \u22EF / More \u2192 Show transcript, copy the text and paste it here. Instagram, Facebook, TikTok or any other site: copy the caption or text and paste it here."></textarea></details><button type="button" class="yt-go" id="ytGo">Make notes \u2192</button><div class="yt-st" id="ytSt" aria-live="polite"></div></div><p class="yt-ft">Works with YouTube videos that have captions, public web pages, articles and PDF links. Instagram, Facebook and TikTok do not share video transcripts, so for those paste the caption or text above. Long pages: the notes cover the main parts spread across the whole text.</p></main>'),
        document.body.appendChild(n));
      var d = function () {
        (n.classList.remove("open"),
          n.classList.remove("sc"),
          (document.documentElement.style.overflow = ""));
      };
      (t("ytX").addEventListener("click", d),
        t("ytHome").addEventListener("click", function () {
          (d(), r.openPdfMaker && r.openPdfMaker());
        }),
        t("ytPm").addEventListener("click", function () {
          (d(), r.openPdfMaker && r.openPdfMaker());
        }),
        t("ytMy").addEventListener("click", function () {
          (d(), r.openMyPdfs && r.openMyPdfs());
        }),
        t("ytCta").addEventListener("click", function () {
          t("ytUrl").focus();
        }),
        n.addEventListener(
          "scroll",
          function () {
            n.classList.toggle("sc", n.scrollTop > 24);
          },
          { passive: !0 },
        ),
        n.addEventListener("keydown", function (i) {
          i.key === "Escape" && d();
        }),
        t("ytPaste").addEventListener("click", function () {
          navigator.clipboard && navigator.clipboard.readText
            ? navigator.clipboard
                .readText()
                .then(function (i) {
                  ((t("ytUrl").value = String(i || "").trim()), g());
                })
                .catch(function () {
                  (t("ytUrl").focus(), y("Press and hold to paste the link."));
                })
            : (t("ytUrl").focus(), y("Press and hold to paste the link."));
        }),
        t("ytUrl").addEventListener("input", g),
        t("ytUrl").addEventListener("keydown", function (i) {
          i.key === "Enter" && x();
        }),
        t("ytGo").addEventListener("click", x),
        (n._close = d));
    }
  }
  function u(e, n) {
    var o = t("ytSt");
    o &&
      ((o.textContent = e || ""), (o.className = "yt-st" + (n ? " err" : "")));
  }
  var h = 0;
  function nu(e) {
    e = String(e || "").trim();
    if (!e || /\s/.test(e) || e.length > 2000) return null;
    try {
      var n = new URL(/^https?:\/\//i.test(e) ? e : "https://" + e);
      return /^https?:$/.test(n.protocol) && n.hostname.indexOf(".") > 0
        ? n
        : null;
    } catch {
      return null;
    }
  }
  function g() {
    clearTimeout(h);
    h = setTimeout(function () {
      var e = f(t("ytUrl").value),
        n = t("ytPv"),
        z = nu(t("ytUrl").value);
      if (!e && !z) {
        n.classList.remove("on");
        return;
      }
      if (!e) {
        t("ytTh").removeAttribute("src");
        t("ytTh").style.visibility = "hidden";
        t("ytTi").textContent = z.hostname.replace(/^www\./, "");
        t("ytAu").textContent =
          z.pathname.length > 1 ? z.pathname.slice(0, 60) : "Link";
        n.classList.add("on");
        return;
      }
      t("ytTh").style.visibility = "";
      ((t("ytTh").src = "https://i.ytimg.com/vi/" + e + "/mqdefault.jpg"),
        (t("ytTi").textContent = "YouTube video"),
        (t("ytAu").textContent = e),
        n.classList.add("on"),
        fetch(
          "https://www.youtube.com/oembed?format=json&url=" +
            encodeURIComponent("https://www.youtube.com/watch?v=" + e),
        )
          .then(function (o) {
            return o.ok ? o.json() : null;
          })
          .then(function (o) {
            o &&
              f(t("ytUrl").value) === e &&
              ((t("ytTi").textContent = o.title || "YouTube video"),
              (t("ytAu").textContent = o.author_name || ""));
          })
          .catch(function () {}));
    }, 250);
  }
  /* asks the link-reader Worker: { ok, kind, text, title } or { ok:false, code, error } */
  async function T(e, n) {
    var o = w();
    if (!o) {
      var a = new Error("Auto transcript is not set up yet.");
      throw ((a.code = "noapi"), a);
    }
    var l = new AbortController(),
      d = setTimeout(function () {
        l.abort();
      }, 40000),
      i,
      c;
    try {
      ((i = await fetch(
        o + "/?url=" + encodeURIComponent(e) + "&lang=" + encodeURIComponent(n),
        { signal: l.signal },
      )),
        (c = await i.json()));
    } catch {
      var p = new Error("Could not reach the link reader.");
      throw ((p.code = "net"), p);
    } finally {
      clearTimeout(d);
    }
    if (!i.ok || !c || c.ok === !1 || (!c.text && c.kind !== "file")) {
      var s = new Error((c && c.error) || "Could not read this link.");
      throw ((s.code = (c && c.code) || "none"), s);
    }
    if (c.kind === "file") {
      /* PDF link: bring the file here and read it with the normal PDF reader */
      var fr = await fetch(o + "/?raw=1&url=" + encodeURIComponent(e));
      if (!fr.ok) {
        var s2 = new Error("Could not download this PDF.");
        throw ((s2.code = "none"), s2);
      }
      var bl = await fr.blob();
      if (!r.readDoc) {
        var s3 = new Error("PDF reader is not ready.");
        throw ((s3.code = "none"), s3);
      }
      var tx = await r.readDoc(
        new File([bl], (c.title || "document") + ".pdf", {
          type: "application/pdf",
        }),
      );
      c.text = String(tx || "");
    }
    return c;
  }
  function P(e, n) {
    if (
      ((e = String(e || "")
        .replace(/\s+/g, " ")
        .trim()),
      e.length <= n)
    )
      return e;
    var o = 6,
      a = Math.floor(n / o),
      l = (e.length - a) / (o - 1),
      d = [],
      i;
    for (i = 0; i < o; i++)
      d.push(e.slice(Math.round(i * l), Math.round(i * l) + a));
    return d.join(" \u2026 ");
  }
  async function x() {
    if (!b) {
      var e = f(t("ytUrl").value),
        z = nu(t("ytUrl").value),
        n = String(t("ytTx").value || "").trim();
      if (!z && n.length < 200) {
        u("Paste a valid link first (for example a YouTube or website link).", !0);
        return;
      }
      if (typeof window.nbCallAi != "function") {
        u("The AI is still loading. Try again in a moment.", !0);
        return;
      }
      ((b = !0), (t("ytGo").disabled = !0), u("Reading the link…"));
      try {
        var o =
            z && t("ytTi").textContent && t("ytTi").textContent !== "YouTube video"
              ? t("ytTi").textContent
              : "",
          a = n,
          l =
            t("ytLang").value === "Hindi"
              ? "hi"
              : t("ytLang").value === "English"
                ? "en"
                : "hi";
        if (n.length < 200) {
          var d = await T(z.href, l);
          ((a = d.text), (o = d.title || o));
        }
        if (a.replace(/\s/g, "").length < 150)
          throw Object.assign(
            new Error("The text is too short to make notes."),
            { code: "short" },
          );
        u("Making notes…");
        var i = {
          title: (
            o || (e ? "YouTube video notes" : "Notes from link")
          ).slice(0, 170),
          text: P(a, 9e3),
          cls: parseInt(t("ytCls").value, 10),
          type: t("ytType").value,
          lang: t("ytLang").value,
          pics: t("ytPics").value === "1",
          auto: !0,
        };
        (t("nbYt")._close(),
          u(""),
          r.notesFromText
            ? r.notesFromText(i)
            : y("Notes Maker is not ready."));
      } catch (s) {
        var c =
          s && s.code === "noapi"
            ? 'The link reader is not set up on this site yet. Open "Link not working?" below, paste the text and tap Make notes again.'
            : s && s.code === "net"
              ? "Could not reach the link reader. Check the internet, or paste the text below."
              : s && s.code === "nocaptions"
                ? "This video has no captions. Paste the transcript below, or try another video."
                : s && s.code === "social"
                  ? "This site does not share video text. Copy the caption or the text and paste it below."
                  : /youtube said|403|blocked|forbidden|HTTP \d+/i.test((s && s.message) || "") || (s && s.code === "blocked")
                    ? "YouTube is not letting our server read this video right now. Please paste the transcript below (video: tap \u22EF More \u2192 Show transcript \u2192 copy), or try another video."
                    : (s && s.message) || "Something went wrong.";
        (u(c, !0),
          s &&
            (/^(noapi|nocaptions|net|social|blocked|empty|media|unsupported|short|unavailable|toobig)$/.test(
              s.code,
            ) || /youtube said|403|forbidden/i.test(s.message || "")) &&
            (t("ytMan").open = !0));
      }
      b = !1;
      var p = t("ytGo");
      p && (p.disabled = !1);
    }
  }
  ((r.openYoutube = function () {
    Y();
    var e = t("nbYt");
    (r.closeSiteMenu && r.closeSiteMenu(),
      e.classList.add("open"),
      (e.scrollTop = 0),
      (document.documentElement.style.overflow = "hidden"),
      setTimeout(function () {
        try {
          t("ytUrl").focus({ preventScroll: !0 });
        } catch {}
      }, 120));
  }),
    (r.parseYoutubeId = f));
})();
