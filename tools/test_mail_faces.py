"""Local DOM regression. Run python tools/test_mail_faces.py [chromium|webkit].
Needs Playwright and the selected browser. No website login, data or CDN access.
"""
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(page, owner):
    panel = "owner-chat-panel" if owner else "message-dialog"
    foot = "owner-chat-hint" if owner else "message-privacy"
    thread = "owner-chat-thread" if owner else "message-thread"
    page.set_content(f"""<section class="{panel}">
        <div class="mail-window"><div class="{thread}"></div></div>
        <form><textarea name="body"></textarea><button type="submit">Send</button></form>
        <small class="{foot}"></small></section>""")
    for name in ("mail-faces.js", "mail-history.js"):
        page.add_script_tag(path=ROOT / name)
    page.evaluate("""mine=>{
        const box=document.querySelector('.mail-window');
        window.mail=LynnMailbox({mine});
        mail.attach(box,false);mail.attach(box,false);
    }""", "owner" if owner else "lynn")
    toggle, field = page.locator(".face-toggle"), page.locator("textarea")
    expect(toggle).to_have_count(1)
    hint, preview = page.locator(".window-hint"), page.locator(".face-preview")
    expect(hint).to_have_text("仅彼此可见")
    field.fill("A_B")
    expect(hint).to_have_text("本机草稿")
    field.evaluate("f=>f.setSelectionRange(1,2)")
    toggle.press("Enter")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Enter")
    expect(field).to_have_value("A[捂脸]B")
    page.locator('.face-pick[aria-label="爱心"]').click()
    expect(field).to_have_value("A[捂脸][爱心]B")
    expect(preview).to_have_attribute("aria-hidden", "true")
    assert preview.text_content() == "A[捂脸][爱心]B"
    expect(preview.locator(".letter-face")).to_have_count(2)
    assert preview.locator(".face-caret").evaluate("n=>n.previousSibling.textContent") == "A[捂脸][爱心]"
    page.locator(".face-erase").click()
    expect(field).to_have_value("A[捂脸]B")
    page.keyboard.press("Escape")
    expect(toggle).to_be_focused()
    assert preview.text_content() == "A[捂脸]B"
    field.focus()
    expect(preview).to_be_empty()
    assert field.get_attribute("data-face-preview") is None
    field.fill("<b>原样</b>[未知][微笑]")
    toggle.click()
    assert preview.text_content() == "<b>原样</b>[未知][微笑]"
    assert preview.locator("b").count() == 0
    expect(preview.locator(".letter-face")).to_have_count(1)
    names = []
    for tab in ("笑脸", "动作", "生活"):
        page.locator(f'.face-tab[aria-label="{tab}"]').click()
        names += page.locator(".face-pick").evaluate_all("bs=>bs.map(b=>b.ariaLabel || b.getAttribute('aria-label'))")
    assert len(names) == len(set(names)) == 147
    assert {"微笑", "捂脸", "旺柴", "合十", "加油", "烟花"}.issubset(names)
    assert page.locator(".window-foot button:not([type=button])").count() == 0
    text = "<b>hello</b> [未定义]\n" + "".join(f"[{name}]" for name in names)
    page.evaluate("""body=>{
        mail.sent({id:1,body,createdAt:Date.now(),sender:'owner'});
        mail.attach(document.querySelector('.mail-window'),false);
    }""", text)
    p = page.locator("article p")
    assert p.text_content() == text
    assert p.locator("b").count() == 0
    expect(p.locator(".letter-face")).to_have_count(147)
    page.locator("[data-mail-find]").click()
    page.locator(".mail-finder input").fill("捂脸")
    expect(p.locator("mark .letter-face")).to_have_count(1)
    page.locator("[data-find-close]").click()
    assert p.text_content() == text
    expect(p.locator(".letter-face")).to_have_count(147)
    page.evaluate("document.querySelector('form').reset()")
    expect(hint).to_have_text("仅彼此可见")
    expect(preview).to_be_empty()
    expect(field).to_have_value("")
    page.evaluate("mail.detach()")
    expect(toggle).to_have_count(0)
    expect(preview).to_have_count(0)
    assert field.get_attribute("data-face-preview") is None


if __name__ == "__main__":
    engine = sys.argv[1] if len(sys.argv) > 1 else "chromium"
    with sync_playwright() as pw:
        browser = getattr(pw, engine).launch()
        context = browser.new_context(offline=True, service_workers="block")
        context.route("**/*", lambda route: route.abort())
        errors = []
        for owner in (False, True):
            page = context.new_page()
            page.set_default_timeout(4000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            check(page, owner)
            page.close()
        browser.close()
        assert not errors, errors
        print(f"{engine}: both mailboxes; 147 unique codes, selection, keyboard, search and literal text OK")
