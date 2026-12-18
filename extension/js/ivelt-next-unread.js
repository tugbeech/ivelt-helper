(() => {
  'use strict';

  const CONFIGS = [
    {
      key: 'badankt',
      buttonId: '#badankt_notification_list_button',
      dropdownId: '#badankt_notification_list'
    },
    {
      key: 'dermant',
      buttonId: '#dermant_notification_list_button',
      dropdownId: '#dermant_notification_list'
    },
    {
      key: 'citirt',
      buttonId: '#citirt_notification_list_button',
      dropdownId: '#citirt_notification_list'
    },
    {
      key: 'notifications',
      buttonId: '#notification_list_button',
      dropdownId: '#notification_list'
    }
  ];

  const BTN_CLASS = 'ivelt-unread-nav-btn';

  function getUnreadNotifications(dropdownSelector) {
    const items = Array.from(document.querySelectorAll(`${dropdownSelector} ul > li`));
    return items
      .filter((li) => !li.classList.contains('no_notifications') && Boolean(li.querySelector('a.mark_read')))
      .map((li) => {
        const block = li.querySelector('a.notification-block');
        const markLink = li.querySelector('a.mark_read');
        const targetUrl = block?.getAttribute('data-real-url') || block?.href;
        return { li, block, markLink, targetUrl };
      })
      .filter((entry) => Boolean(entry.targetUrl));
  }

  function hasRealItems(dropdownSelector) {
    const items = Array.from(document.querySelectorAll(`${dropdownSelector} ul > li`));
    return items.some((li) => !li.classList.contains('no_notifications'));
  }

  function waitForNotificationItems(dropdownSelector, timeoutMs = 1500) {
    return new Promise((resolve) => {
      const existingUnread = getUnreadNotifications(dropdownSelector);
      if (existingUnread.length > 0 || hasRealItems(dropdownSelector)) {
        resolve(existingUnread);
        return;
      }

      const listContainer = document.querySelector(dropdownSelector) || document.body;
      let settled = false;

      const finish = (results) => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        clearTimeout(timer);
        resolve(results);
      };

      const observer = new MutationObserver(() => {
        if (hasRealItems(dropdownSelector)) {
          finish(getUnreadNotifications(dropdownSelector));
        }
      });

      observer.observe(listContainer, { childList: true, subtree: true });

      const timer = setTimeout(() => {
        finish(getUnreadNotifications(dropdownSelector));
      }, timeoutMs);
    });
  }

  async function ensureDropdownLoaded(cfg) {
    if (hasRealItems(cfg.dropdownId)) {
      return getUnreadNotifications(cfg.dropdownId);
    }

    const trigger = document.querySelector(cfg.buttonId);
    if (!trigger) return [];

    const dropdown = document.querySelector(cfg.dropdownId);
    const isOpen =
      dropdown?.classList.contains('visible') ||
      getComputedStyle(dropdown || trigger).display === 'block';

    if (!isOpen) {
      trigger.click();
    }

    return waitForNotificationItems(cfg.dropdownId, 1500);
  }

  async function navigateToUnread(event, cfg, pickMode) {
    event.preventDefault();
    event.stopPropagation();

    const unread = await ensureDropdownLoaded(cfg);
    if (!unread.length) return;

    const target = pickMode === 'oldest'
      ? unread[unread.length - 1]
      : unread[0];

    if (target.markLink?.href) {
      fetch(target.markLink.href, { credentials: 'same-origin' }).catch(() => {});
    }

    window.location.href = target.targetUrl;
  }

  function createNavButton(cfg, pickMode) {
    const isOldest = pickMode === 'oldest';
    const btn = document.createElement('a');
    btn.id = `ivelt_${pickMode}_unread_btn_${cfg.key}`;
    btn.className = BTN_CLASS;
    btn.href = `#${pickMode}-unread-${cfg.key}`;
    btn.title = isOldest ? 'Oldest Unread Notification' : 'Newest Unread Notification';
    btn.setAttribute('aria-label', btn.title);
    btn.textContent = isOldest ? '⏮' : '⏭';

    btn.style.cssText = [
      'display: inline-flex',
      'align-items: center',
      'justify-content: center',
      'margin: 0 2px',
      'padding: 2px 5px',
      'border: 1px solid rgba(0, 0, 0, 0.2)',
      'border-radius: 3px',
      'background: #ffffff',
      'color: #111111',
      'font-size: 12px',
      'line-height: 1.2',
      'text-decoration: none',
      'cursor: pointer',
      'vertical-align: middle'
    ].join(';');

    btn.addEventListener('click', (e) => navigateToUnread(e, cfg, pickMode));
    return btn;
  }

  function cleanupDuplicates(parentLi, keepIds) {
    if (!parentLi) return;
    parentLi.querySelectorAll(`.${BTN_CLASS}, [id^="ivelt_next_unread_btn"], [id^="ivelt_oldest_unread_btn"]`).forEach((el) => {
      if (!keepIds.includes(el.id)) {
        el.remove();
      }
    });
  }

  function updateButtonState(btn, dropdownSelector) {
    if (!btn) return;
    const allItems = Array.from(document.querySelectorAll(`${dropdownSelector} ul > li`));
    if (!allItems.length) {
      btn.style.opacity = '1';
      btn.setAttribute('aria-disabled', 'false');
      return;
    }

    const unreadCount = getUnreadNotifications(dropdownSelector).length;
    btn.style.opacity = unreadCount > 0 ? '1' : '0.45';
    btn.setAttribute('aria-disabled', unreadCount > 0 ? 'false' : 'true');
  }

  function initForConfig(cfg) {
    const trigger = document.querySelector(cfg.buttonId);
    if (!trigger) return;

    const newestId = `ivelt_newest_unread_btn_${cfg.key}`;
    const oldestId = `ivelt_oldest_unread_btn_${cfg.key}`;
    const parentLi = trigger.closest('li');
    cleanupDuplicates(parentLi, [newestId, oldestId]);

    let newestBtn = document.getElementById(newestId);
    let oldestBtn = document.getElementById(oldestId);

    if (!newestBtn || !oldestBtn) {
      newestBtn = createNavButton(cfg, 'newest');
      oldestBtn = createNavButton(cfg, 'oldest');
      trigger.insertAdjacentElement('afterend', oldestBtn);
      oldestBtn.insertAdjacentElement('afterend', newestBtn);
    }

    updateButtonState(newestBtn, cfg.dropdownId);
    updateButtonState(oldestBtn, cfg.dropdownId);

    const list = document.querySelector(cfg.dropdownId);
    if (list && !list.dataset.iveltUnreadObserved) {
      list.dataset.iveltUnreadObserved = 'true';
      new MutationObserver(() => {
        updateButtonState(newestBtn, cfg.dropdownId);
        updateButtonState(oldestBtn, cfg.dropdownId);
      }).observe(list, {
        childList: true,
        subtree: true
      });
    }
  }

  function initAll() {
    CONFIGS.forEach(initForConfig);
  }

  initAll();

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const missing = CONFIGS.some((cfg) => {
        const trigger = document.querySelector(cfg.buttonId);
        return (
          trigger &&
          (!document.getElementById(`ivelt_newest_unread_btn_${cfg.key}`) ||
            !document.getElementById(`ivelt_oldest_unread_btn_${cfg.key}`))
        );
      });
      if (missing) {
        initAll();
      }
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
