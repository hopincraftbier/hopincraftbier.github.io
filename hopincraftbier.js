const version = 'v8.31';
let currentLanguage;

const txtNl1 = '<div class="dtooltip"><p class="hover question">Kortingscoupon</p><p class="dtooltiptext">Afhankelijk van de gekozen betaling en levering, kunt u een kortingscoupon krijgen die te gebruiken is bij een volgende bestelling. Voor dit bier ziet u de bedragen in deze tabel</p></div><table class="discount-table"><thead><tr class="first_header"><th></th><th colspan="2">Manier van levering</th></tr><tr><th>Manier van betaling</th><th>Afhaling</th><th>Levering</th></tr></thead><tbody><tr><td class="header">Betalen bij afhaling</td><td>€ ';
const txtNl2 = '</td><td> - </td></tr><tr><td class="header">Overschrijving</td><td>€ ';
const txtNl3 = '</td><td>€ ';
const txtNl4 = '</td></tr><tr><td class="header">Online betaling</td><td>€ ';
const txtNl5 = '</td><td>€ 0</td></tr></tbody></table></div>';

const txtEn1 = '<div class="dtooltip"><p class="hover question">Discount coupon</p><p class="dtooltiptext">Depending on the chosen payment and delivery, you can get a discount coupon that can be used for a next order. For this beer you can see the amounts in this table</p></div><table class="discount-table"><thead><tr class="first_header"><th></th><th colspan="2">Method of delivery</th></tr><tr><th>Method of payment</th><th>Pickup</th><th>Delivery</th></tr></thead><tbody><tr><td class="header">Payment upon pickup</td><td>€ ';
const txtEn2 = '</td><td> - </td></tr><tr><td class="header">Money transfer</td><td>€ ';
const txtEn3 = '</td><td>€ ';
const txtEn4 = '</td></tr><tr><td class="header">Online payment</td><td>€ ';
const txtEn5 = '</td><td>€ 0</td></tr></tbody></table></div>';

const FREE_SHIPPING_THRESHOLD = {
    BE: 100,
    NL: 100,
    FR: 200,
    DE: 200,
    LU: 200,
    ES: 250,
    FI: 250,
    IT: 250,
    AT: 200,
    LV: 200,
    LT: 200,
    EE: 250,
    IE: 200,
    PT: 200,
    SE: 200,
    PL: 200,
    CZ: 200,
    HU: 200,
    HR: 200,
    DK: 200,
    SI: 200,
    SK: 200,
};

const countries = Object.keys(FREE_SHIPPING_THRESHOLD);

// let debug = false;
// let prodMode = true;
let process = false;

// let cookieProdMode = document.cookie.split('; ').find(row => row.startsWith('prodMode='));
// if (cookieProdMode) {
//     prodMode = cookieProdMode.split('=')[1] === 'true';
// }
// let cookieDebug = document.cookie.split('; ').find(row => row.startsWith('debug='));
// if (cookieDebug) {
//     debug = cookieDebug.split('=')[1] === 'true';
// }

handleAgeConfirmation();
redirectWhenNeeded();
Ecwid.OnAPILoaded.add(function() {
    try {
        window.ec = window.ec || Object();
        window.ec.storefront = window.ec.storefront || Object();
        window.ec.storefront.shopping_cart_show_weight = true;

        Ecwid.refreshConfig && Ecwid.refreshConfig();
    } catch (error) {
        log(error);
    }
    log("HopInCraftbier " + version + ". Ecwid JS API is loaded");
});

Ecwid.OnPageLoad.add(function() {
    process = false;
    redirectWhenNeeded();
    handleAgeConfirmation();
});

Ecwid.OnPageLoaded.add(function(page){
    process = true;
    log(JSON.stringify(page));
    processHeader();
    if (page.type === 'CATEGORY' || page.type === 'SEARCH') {
        processProductBrowserPage();

    } else if (page.type === 'PRODUCT') {
        processProductPage(false);
        moveSubtitle();
        processStock();
        processExpectedPrice();

    } else if (page.type === 'SITE') {
        processInfoPages();

    } else if (page.type === 'CART' || page.type === 'CHECKOUT_ADDRESS' || page.type === 'CHECKOUT_DELIVERY' || page.type === 'CHECKOUT_ADDRESS_BOOK' || page.type === 'CHECKOUT_PAYMENT_DETAILS') {
        processCartPage();

    } else if (page.type === 'FAVORITES') {

    } else if (page.type === 'ORDER_CONFIRMATION') {

    }
});
document.addEventListener("visibilitychange", (event) => {
    if (document.visibilityState === "visible" && process) {
        redirectWhenNeeded();
        handleAgeConfirmation();
        processInfoPages();
        processCartPage();
        processProductBrowserPage();
        processProductPage(false);
    }
});

const priceO = new MutationObserver(function (ms) {
    if (process) {
        ms.forEach(function (m) {
            processProductPage(false);
        })
    }
});
const cartTotalMo = new MutationObserver(function (ms) {
    if (process) {
        processInfoPages();
        processProductBrowserPage();
        processProductPage(false);
        processStock();
        processExpectedPrice();
        processCartPage();

        ms.forEach(function (m) {
            for (let i = 0; i < m.addedNodes.length; i++) {
                if (m.addedNodes[i].nodeType === Node.ELEMENT_NODE) {
                    if (typeof m.addedNodes[i].className == "string") {
                        const className = m.addedNodes[i].className;
                        if (className && className !== '') {
                            log('added node classname: ' + className);
                            if (className.indexOf('ec-store ec-store__product-page') >= 0) {
                                processProductPage(true);
                                priceO.observe(document.querySelector('div.product-details__product-price.ec-price-item'), {
                                    childList: true,
                                    subtree: true
                                });
                                processStock();
                            } else if (className.indexOf('ecwid-checkout-notice') >= 0) {
                                translateCheckoutNotice();
                            } else if (className.indexOf('ec-store__cart-page') >= 0 ||
                                className.indexOf('ec-store__checkout-page') ||
                                className.indexOf('ec-cart-step__section')) {
                                processCartPage();
                            }
                        }
                    }
                }
            }
        });
    }
});
cartTotalMo.observe(document, {
    childList: true,
    subtree: true
});
processHeader();

function processStock() {
    log('processStock');
    const x = document.querySelector('.details-product-purchase__place span:not(.mod)');
    if (x) {
        const element = x.parentElement;
        let mod = document.querySelector('.details-product-purchase__place span.mod');
        let txt = x.textContent;
        if (!txt) return;
        if (txt.indexOf('(') >= 0) {
            txt = txt.substring(0, txt.indexOf('(')).trim();
        }
        if (!mod) {
            x.setAttribute('style', 'display: none !important');
            element.insertAdjacentHTML('beforeend', '<span class="mod">' + txt + '</span>');
            mod = document.querySelector('.details-product-purchase__place span.mod');
        }
        const y = txt?.split(':');
        if (y && y.length > 1) {
            const z = Number(y[1].trim().split(' ')[0]);
            if (z < 3) {
                // color should be red
                if (element.style.color !== 'red') {
                    element.style.color = 'red';
                }
            } else if (element.style.color === 'red') {
                element.style.color = 'black';
            }
            if (z > 3) {
                txt = y[0];
            }
        } else if (element.style.color === 'red') {
            element.style.color = 'black';
        }
        if (mod.textContent !== txt) {
            mod.innerHTML = txt;
        }
    }
    const qtyEl = document.querySelector('span.details-product-purchase__in-stock-qty');
    if (qtyEl && qtyEl.style.display !== 'none') {
        qtyEl.setAttribute('style', 'display: none !important');
    }
}

function processAttributes() {
    log('processAttributes');
    let preOrderTxt = "";
    let lng = "";
    if ('EN' === getCustomerLng()) {
        lng = '/en';
    }
    const cbTitle = document.querySelector('h1.product-details__product-title.ec-header-h3');
    if (cbTitle && (cbTitle.textContent === 'Cadeau bon' || cbTitle.textContent === 'Gift card')) {
        return;
    }
    let isPreOrder = false;
    let isVerwacht = false;
    let verwachtTxt = '';
    document.querySelectorAll('span.details-product-attribute__title').forEach(function (p) {
        if (p.textContent.startsWith('hide_')) {
            p.parentElement.setAttribute('style', 'display: none !important');
            if (p.textContent.trim() === 'hide_preorder:') {
                let d = p.parentElement.childNodes[1]?.textContent;
                if (d !== 'Uitverkocht' && d !== 'Sold out' && d !== 'Out of stock') {
                    preOrderTxt = '<strong style="color:red;">PRE-ORDER</strong> ';
                    if ('EN' === getCustomerLng()) {
                        preOrderTxt += ('Expected: ' + d);
                    } else {
                        preOrderTxt += ('Verwacht: ' + d);
                    }
                    isPreOrder = true;
                }
            }
        } else {
            const attribute = p.textContent.trim();
            if (attribute === 'Verwacht:' || attribute === 'Expected:') {
                verwachtTxt = attribute + ' ' + p.parentElement.childNodes[1]?.textContent?.trim();
                if (attribute === 'Verwacht:') {
                    verwachtTxt = verwachtTxt + "<p class='reserve'><a href='https://hopincraftbier.be/procedures/#tile-image-text-KoG9dn' target='_blank'>Meer info over reservaties.</a></p>";
                } else {
                    verwachtTxt = verwachtTxt + "<p class='reserve'><a href='https://hopincraftbier.be/en/procedures/#tile-image-text-KoG9dn' target='_blank'>More info on reservations.</a></p>";
                }
                isVerwacht = true;
            } else
            if (attribute === 'Brouwerij:' || attribute === 'Brewery:' ||
                attribute === 'Type:' ||
                attribute === 'Land:' || attribute === 'Country:' ||
                attribute === 'Categorieën:' || attribute === 'Categories:') {
                const element = p.parentElement.getElementsByClassName('details-product-attribute__value').item(0);
                let content = element.textContent.trim();
                let newContent = "";

                if (attribute === 'Brouwerij:' || attribute === 'Brewery:') {
                    content.split(",").forEach((it) => {
                        let link = lng + '/products/' + it.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replaceAll("’", '').replaceAll('.', '').replaceAll(' ', '-');
                        log('Link: ' + link);
                        if (newContent !== "") {
                            newContent += ", ";
                        }
                        newContent += "<a href=\"" + link + "\" target=\"_blank\">" + it.trim() + "</a>";
                    });
                } else if (attribute === 'Type:') {
                    content.split(",").forEach((it) => {
                        let link = lng + '/products/alle-bieren?attribute_Type=' + it.trim().replaceAll(' ', '+');
                        if (newContent !== "") {
                            newContent += ", ";
                        }
                        newContent += "<a href=\"" + link + "\" target=\"_blank\">" + it.trim() + "</a>";
                    });
                } else if (attribute === 'Land:' || attribute === 'Country:') {
                    content.split(",").forEach((it) => {
                        // /alle-bieren?attribute_Land
                        let link = lng + '/products/alle-bieren?attribute_Land=' + it.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("’", '').replaceAll(' ', '+');
                        if (newContent !== "") {
                            newContent += ", ";
                        }
                        newContent += "<a href=\"" + link + "\" target=\"_blank\">" + it.trim() + "</a>";
                    });
                } else if (attribute === 'Categorieën:' || attribute === 'Categories:') {
                    content.split(",").forEach((it) => {
                        let uri = '';
                        let label = '';
                        if (it.trim() === '185177262') {
                            // 185177262 / Sale: https://hopincraftbier.be/en/products/sale
                            uri = 'sale';
                            label = 'Sale';
                        }
                        if (it.trim() === '183850254') {
                            //     183850254 / Laatste/Last ones: https://hopincraftbier.be/en/products/laatste
                            uri = 'laatste';
                            label = 'EN' === getCustomerLng() ? 'Last ones' : 'Laatste';
                        }
                        if (it.trim() === '182502672') {
                            //     182502672 / Packs: https://hopincraftbier.be/en/products/packs
                            uri = 'packs';
                            label = 'Packs';
                        }
                        if (it.trim() === '177445858') {
                            //     177445858 / Pre-order: https://hopincraftbier.be/en/products/pre-order
                            uri = 'pre-order';
                            label = 'Pre-order';
                        }
                        if (it.trim() === '176745018') {
                            //     176745018 / Nieuw/New: https://hopincraftbier.be/en/products/nieuw
                            uri = 'nieuw';
                            label = 'EN' === getCustomerLng() ? 'New' : 'Nieuw';
                        }
                        if (it.trim() === '178091282') {
                            //     178091282 / Verwacht/Expected: https://hopincraftbier.be/en/products/verwacht                        let link = lng + '/products/' + it.trim().replaceAll("’", '').replaceAll(' ', '+');
                            uri = 'verwacht';
                            label = 'EN' === getCustomerLng() ? 'Expected' : 'Verwacht';
                        }
                        if (uri !== '') {
                            if (newContent !== "") {
                                newContent += ", ";
                            }
                            let link = lng + '/products/' + uri;
                            newContent += "<a href=\"" + link + "\" target=\"_blank\">" + label + "</a>";
                        }
                    });
                }

                if (newContent !== "") {
                    let newElement = document.createElement('dum');
                    newElement.innerHTML = newContent; // escape html
                    if (element.innerHTML !== newElement.innerHTML) {
                        log('Setting content');
                        element.innerHTML = newContent;
                    }
                }
            }
        }
    });
    const buttonTxtEl = document.querySelector('div.form-control--primary button.form-control__button span.form-control__button-text');
    let btnTxt = 'Pre-Order';
    if (buttonTxtEl) {
        const lng = getCustomerLng();
        if (!isPreOrder && isVerwacht) {
            btnTxt = ('EN' === lng ? 'Reserve' : 'Reserveer');
        }
        if ((isPreOrder || isVerwacht) && buttonTxtEl.textContent !== btnTxt) {
            buttonTxtEl.innerHTML = btnTxt;
            if (!isPreOrder && isVerwacht) {
                let titleEl = document.querySelector('div.product-details-module__title');
                let newElement = document.createElement('dum');
                newElement.innerHTML = verwachtTxt;
                if (titleEl && titleEl.textContent !== newElement.textContent) {
                    titleEl.innerHTML = verwachtTxt;
                }
                const taxEl = document.querySelector('div.product-details__product-price-taxes');
                if (taxEl) {
                    taxEl.setAttribute('style', 'display: none !important');
                }
                let buttonEl = document.querySelector('div.form-control--primary button.form-control__button.dtooltip');
                if (!buttonEl) {
                    buttonEl = document.querySelector('div.form-control--primary button.form-control__button:not(.dtooltip)');
                    if (buttonEl) {
                        buttonEl.classList.add('dtooltip');
                        if ('EN' === lng) {
                            buttonEl.insertAdjacentHTML('beforeend', '<p class="dtooltiptext">5% discount on reservations.</p>');
                        } else {
                            buttonEl.insertAdjacentHTML('beforeend', '<p class="dtooltiptext">5% korting op reservaties.</p>');
                        }
                    }
                }
            }
        }
    }
    const preOrderTxtEl = document.querySelector('div.product-details__product-options.details-product-options');
    let newElement = document.createElement('dum');
    newElement.innerHTML = preOrderTxt;
    if (preOrderTxtEl && preOrderTxtEl.textContent !== newElement.textContent) {
        preOrderTxtEl.innerHTML = preOrderTxt;
    }
}

function processProductTitle() {
    log('processProductTitle');
    let brewery = "";
    document.querySelectorAll('span.details-product-attribute__title').forEach(function (p) {
        const attribute = p.textContent.trim();
        if (attribute === 'Brouwerij:' || attribute === 'Brewery:') {
            const element = p.parentElement.getElementsByClassName('details-product-attribute__value').item(0);
            brewery = element.textContent.trim();
        }
    });

    const titleElement = document.querySelector('.product-details__product-title');
    if (titleElement) {
        let breweryElement = document.querySelector('.product-details__product-hop-title p.brewery')
        let titleElement2 = document.querySelector('.product-details__product-hop-title p.title');
        let txt = titleElement.textContent;
        if (!breweryElement) {
            titleElement.setAttribute('style', 'display: none !important');
            titleElement.parentElement.insertAdjacentHTML('afterbegin', '<div class="product-details__product-hop-title"><p class="brewery"></p><p class="title"></p></div>');
            breweryElement = document.querySelector('.product-details__product-hop-title p.brewery');
            titleElement2 = document.querySelector('.product-details__product-hop-title p.title');
        }
        if (breweryElement.textContent !== brewery) {
            breweryElement.textContent = brewery;
        }
        if (txt.indexOf(brewery + " - ") >= 0) {
            txt = txt.replace(brewery + " - ", "").trim();
        } else if (txt.indexOf(" - ") >= 0) {
            txt = txt.replace(txt.split(" - ")[0] + " - ", "").trim();
        }
        if (titleElement2.textContent !== txt) {
            titleElement2.textContent = txt;
        }
    }
}

function processExpectedPrice() {
    log('processExpectedPrice');
    let price = "";
    const priceElement = document.querySelector('div.product-details__product-price span.details-product-price__value');
    if (priceElement) {
        document.querySelectorAll('span.details-product-attribute__title').forEach(function (p) {
            const attribute = p.textContent.trim();
            if (attribute.trim() === 'hide_max_prijs:' || attribute.trim() === 'hide_max_price:') {
                const element = p.parentElement.getElementsByClassName('details-product-attribute__value').item(0);
                if (attribute.trim() === 'hide_max_prijs:') {
                    price = "Verwachte prijs minder dan " + element.textContent.trim();
                } else {
                    price = "Expected price lower than " + element.textContent.trim();
                }
            }
        });
        let hopPriceElement = document.querySelector('div.product-details__product-price span.details-product-hop__price__value');
        if (price !== "") {
            if (!hopPriceElement) {
                priceElement.parentElement.insertAdjacentHTML('beforeend', '<span class="details-product-hop__price__value"></span>');
                hopPriceElement = document.querySelector('div.product-details__product-price span.details-product-hop__price__value');
            }
            if (priceElement.style.display !== 'none') {
                priceElement.setAttribute('style', 'display: none !important');
            }
            if (hopPriceElement) {
                if (hopPriceElement.style.display !== 'inline') {
                    hopPriceElement.setAttribute('style', 'display: inline !important');
                }
                if (hopPriceElement.textContent !== price) {
                    hopPriceElement.innerHTML = price;
                }
            }
        } else {
            if (priceElement.style.display !== 'inline') {
                priceElement.setAttribute('style', 'display: inline !important');
            }
            if (hopPriceElement && hopPriceElement.style.display !== 'none') {
                hopPriceElement.setAttribute('style', 'display: none !important');
            }
        }
    }
}

function soonLabel() {
    log('soonLabel');
    let notSoldOut = false;
    let preorderSoldOut = false;
    let verwachtTxt = '';
    let status = '';
    document.querySelectorAll('div.product-details__product-attributes div.details-product-attribute span.details-product-attribute__title').forEach(
        function (item) {
            if (item.textContent.trim() === 'hide_preorder:') {
                let d = item.parentElement.childNodes[1]?.textContent;
                if (d === 'Uitverkocht' || d === 'Sold out' || d === 'Out of stock') {
                    preorderSoldOut = true;
                }
                status = 'preorder';
            } else if (item.textContent.trim() === 'Verwacht:' || item.textContent.trim() === 'Expected:') {
                notSoldOut = true;
                verwachtTxt = item.textContent.trim() + ' ' + item.parentElement.childNodes[1]?.textContent?.trim();
                if (item.textContent.trim() === 'Verwacht:') {
                    verwachtTxt = verwachtTxt + "<p class='reserve'>Stuur ons een <a href='mailto:info@hopincraftbier.be'>email</a> of een <a href='https://wa.me/32494626330' target='_blank'>whatsapp bericht</a> om dit bier te 'reserveren' en krijg <span style=\"font-family: 'Bangers', Ubuntu, system-ui;letter-spacing: 1.4px;font-size: 15px;color: red;\">5% korting</span>. <a href='https://hopincraftbier.be/products/verwacht' target='_blank'>Meer info.</a></p>";
                } else {
                    verwachtTxt = verwachtTxt + "<p class='reserve'>Send us an <a href='mailto:info@hopincraftbier.be'>email</a> or a <a href='https://wa.me/32494626330' target='_blank'>whatsapp</a> message to ‘reserve’ this beer and get a <span style=\"font-family: 'Bangers', Ubuntu, system-ui;letter-spacing: 1.4px;font-size: 15px;color: red;\">5% discount</span>. <a href='https://hopincraftbier.be/en/products/verwacht' target='_blank'>More info.</a></p>";
                }
                status = 'verwacht';
            }
        });
    if (!preorderSoldOut && (notSoldOut || (document.querySelector('div.product-details__product-price.ec-price-item')?.getAttribute('content') === "0" && document.querySelector('div.product-details__product-soldout')))) {
        let soldOutEl = document.querySelector('div.ec-label.label--flag.label--attention div.label__text');
        if (soldOutEl && !(soldOutEl.textContent === 'Verwacht' || soldOutEl.textContent === 'Expected')) {
            if (soldOutEl.textContent === 'Uitverkocht') {
                soldOutEl.innerHTML = 'Verwacht';
            } else {
                soldOutEl.innerHTML = 'Expected';
            }
        }
        let soldOutEl2 = document.querySelector('div.product-details-module__title.details-product-purchase__sold-out');
        let newElement = document.createElement('dum');
        newElement.innerHTML = verwachtTxt;
        if (soldOutEl2 && soldOutEl2.textContent !== newElement.textContent) {
            soldOutEl2.innerHTML = verwachtTxt;
        }
    }
    return status;
}

function processExpectedLabels() {
    if (document.querySelector('.ecwid-productBrowser')) {
        log('processExpectedLabels');
        let verwachtTxt = '';
        document.querySelectorAll('div.grid-product__wrap-inner').forEach(function (p) {
            const lint = p.querySelector('div.label__text')?.textContent;
            if (lint === 'Sold out' || lint === 'Uitverkocht' || lint === 'Out of stock') return;
            let buyNowEl = p.querySelector('div.grid-product__button.grid-product__buy-now');
            if (buyNowEl?.textContent === 'Sold out'
                || buyNowEl?.textContent === 'Out of stock'
                || buyNowEl?.textContent === 'Uitverkocht'
                || buyNowEl?.textContent === 'Reserveer'
                || buyNowEl?.textContent === 'Reserve') {
                if (buyNowEl?.textContent !== 'Reserveer' && buyNowEl?.textContent !== 'Reserve') {
                    if (buyNowEl.style.display !== 'none') {
                        buyNowEl.setAttribute('style', 'display: none !important');
                    }
                }
                if (document.querySelector('h1.page-title__name.ec-header-h1')?.textContent?.trim() !== 'Pre-order') {
                    let priceEl = p.querySelector('div.grid-product__price');
                    if (priceEl && priceEl.style.display !== 'none') {
                        priceEl.setAttribute('style', 'display: none !important');
                    }
                }
            }
        });
    }
}

function addCouponInfo(toScroll) {
    log('addCouponInfo');
    const priceRowEl = document.querySelector('div.product-details-module.product-details__product-price-row');
    if (!priceRowEl) {
        return;
    }

    const attrValSelector = '.ec-store.ec-store__product-page .details-product-attribute:nth-child($) .details-product-attribute__value';
    let dc = document.querySelector('#discountContainer');
    if (!dc) {
        priceRowEl.insertAdjacentHTML('beforeend', '<div id="discountContainer"></div>');
        dc = document.querySelector('#discountContainer');
    }
    const c1E = document.querySelector(attrValSelector.replace('$', '1'));
    if (c1E) {
        let custDisc = 0;
        let discElement = document.querySelector('span.details-product-price-discount__value');
        if (discElement) {
            custDisc = Number(discElement.textContent.replace("%", ""));
        }
        let c1 = c1E.textContent;
        if (c1 !== "0" && !isNaN(c1.replace(",", ".").trim())) {
            let c2 = document.querySelector(attrValSelector.replace('$', '2')).textContent;
            let c3 = document.querySelector(attrValSelector.replace('$', '3')).textContent;

            c1 = calcDiscount(Number(c1.replace(",", ".")), custDisc).toString();
            c2 = calcDiscount(Number(c2.replace(",", ".")), custDisc).toString();
            c3 = calcDiscount(Number(c3.replace(",", ".")), custDisc).toString();
            let txt;
            if ('EN' === getCustomerLng()) {
                txt = txtEn1 + c1 + txtEn2 + c1 + txtEn3 + c3 + txtEn4 + c2 + txtEn5;
            } else {
                txt = txtNl1 + c1 + txtNl2 + c1 + txtNl3 + c3 + txtNl4 + c2 + txtNl5;
            }

            let newElement = document.createElement('dum');
            newElement.innerHTML = txt;
            if (dc.textContent !== newElement.textContent) {
                dc.innerHTML = txt;
            }
            if (toScroll) {
                window.scrollTo({top: 0, behavior: 'smooth'});
            }
            if (dc.style.display !== 'block') {
                dc.setAttribute('style', 'display: block !important');
            }
        } else {
            if (dc.style.display !== 'none') {
                dc.setAttribute('style', 'display: none !important');
            }
        }
    } else {
        if (dc.style.display !== 'none') {
            dc.setAttribute('style', 'display: none !important');
        }
    }
}

// ---- module scope: created once, reused across every moveSubtitle() call ----
const STORE_ID = '112251271';
const RANDOMIZER = 'W3NlY3JldF84QnNzU3AxV0NFRDJoWlc4bUhaRldFZ2FISnppSlk3V10=';
const productCache = new Map();        // pid -> product
// module scope: avoid re-fetching the same product on every cart change
const verpakkingCache = new Map();

const untappdBadge = document.createElement('div');
untappdBadge.className = 'untappd';
untappdBadge.innerHTML =
    '<img src="https://d2j6dbq0eux0bg.cloudfront.net/images/wysiwyg/product/112251271/724600919/1739827248845232524408/untappd_icon64_png.png" ' +
    'width="16" height="16" alt="Untappd"><span></span>';

(function injectUntappdCss() {
    if (document.getElementById('untappd-css')) return;
    const style = document.createElement('style');
    style.id = 'untappd-css';
    style.textContent =
        '.untappd span{padding-left:4px !important;}' +
        '.untappd img{width:16px;height:16px;display:inline-block;}';
    document.head.appendChild(style);
})();

function getProductInfo(productId) {
    if (productInfoCache.has(productId)) {
        return Promise.resolve(productInfoCache.get(productId));
    }
    return Promise.resolve($.ajax({
        type: "GET",
        url: "https://app.ecwid.com/api/v3/112251271/products/" + productId +
            "?responseFields=id,attributes",
        dataType: "json",
        headers: {
            "Cache-Control": "no-cache",
            'Authorization': 'Bearer ' + atob(RANDOMIZER).replace('[','').replace(']', ''),
        }
    })).then(function (resp) {
        let verpakking = null;
        let units = 1;

        (resp.attributes || []).forEach(function (attr) {
            const name = String(attr.name || "").trim().toLowerCase();
            if (name === "verpakking") {
                verpakking = String(attr.value || "").trim();
            } else if (name === "bundle_skus") {
                const ids = String(attr.value || "")
                    .split(",")
                    .map(function (s) { return s.trim(); })
                    .filter(Boolean);
                if (ids.length > 0) units = ids.length;
            }
        });

        const info = { verpakking: verpakking, units: units };
        productInfoCache.set(productId, info);
        return info;
    });
}

function fetchProducts(ids) {
    const chunks = [];
    for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));

    return Promise.all(chunks.map(function (chunk) {
        return Promise.resolve($.ajax({
            type: 'GET',
            url: 'https://app.ecwid.com/api/v3/' + STORE_ID + '/products',
            data: {
                productId: chunk.join(','),
                limit: 100,
                responseFields: 'items(id,price,attributes)'
            },
            dataType: 'json',
            headers: { 'Authorization': 'Bearer ' + atob(RANDOMIZER).replace('[','').replace(']', '') }
        }));
    })).then(function (pages) {
        pages.forEach(function (page) {
            (page.items || []).forEach(function (item) {
                productCache.set(String(item.id), item);
            });
        });
    });
}

function untappdScore(product) {
    let value;
    (product.attributes || []).forEach(function (attr) {
        if (attr.name === 'Untappd') value = attr.value;
    });
    return value ? value.split('(')[0] : 'N/A';
}

function moveSubtitle() {
    log('moveSubtitle');

    const subtitles = document.querySelectorAll(
        'div.grid-product__wrap-inner > div.grid-product__subtitle:not([data-untappd])'
    );
    if (!subtitles.length) return Promise.resolve();

    // 1. read the DOM only
    const jobs = [];
    subtitles.forEach(function (p) {
        const wrap = p.closest('div.grid-product__wrap');
        if (!wrap) return;
        p.setAttribute('data-untappd', 'pending');
        jobs.push({
            el: p,
            wrap: wrap,
            pid: wrap.getAttribute('data-product-id'),
            imgWrap: p.parentElement.querySelector('div.grid-product__image-wrap')
        });
    });
    if (!jobs.length) return Promise.resolve();

    // 2. move the subtitles, one layout pass
    requestAnimationFrame(function () {
        jobs.forEach(function (job) {
            if (job.imgWrap) job.imgWrap.parentElement.appendChild(job.el);
        });
    });

    // 3. one batched request for whatever isn't cached
    const missing = jobs
        .map(function (job) { return job.pid; })
        .filter(function (pid) { return pid && !productCache.has(pid); });

    return (missing.length ? fetchProducts(missing) : Promise.resolve())
        .then(function () {
            requestAnimationFrame(function () {
                jobs.forEach(function (job) {
                    const product = productCache.get(job.pid);
                    if (!product) {
                        job.el.removeAttribute('data-untappd');   // allow a later retry
                        return;
                    }
                    const badge = untappdBadge.cloneNode(true);
                    badge.lastChild.textContent = untappdScore(product);
                    job.el.lastChild.appendChild(badge);
                    job.el.setAttribute('data-untappd', 'done');
                    showMaxPrice(job.wrap, product);
                });
            });
        })
        .catch(function (err) {
            log('moveSubtitle failed: ' + err);
            jobs.forEach(function (job) { job.el.removeAttribute('data-untappd'); });
        });
}

function showMaxPrice(element, resp) {
    if (resp?.price === 0) {
        let maxPrice;
        resp.attributes.forEach(function(attr){
            if (attr.name === 'hide_max_prijs') maxPrice = 'Max ' + attr.value;
        })
        const priceValueElement = element.querySelector('div.grid-product__price-value');
        if (priceValueElement && priceValueElement.textContent !== maxPrice) {
            priceValueElement.setAttribute('style', 'display: block !important;color: #888 !important; font-size: 12px !important;');
            priceValueElement.textContent = maxPrice;
            const priceElement = element.querySelector('div.grid-product__price');
            if (priceElement) {
                const clonedPriceElement = priceElement.cloneNode(true);
                priceElement.after(clonedPriceElement);
                clonedPriceElement.setAttribute('style', 'display: flex !important');
            }
        }
    }
}

function calcDiscount(num, custDisc) {
    return Math.round(((num * (100 - custDisc) / 100) + Number.EPSILON) * 100) / 100;
}

function redirectWhenNeeded() {
    log('redirectWhenNeeded');
    if (window.location.href.endsWith('/products')) {
        let newLoc = window.location.href + '/alle-bieren';
        window.location.replace(newLoc);
    }
}

function handleAgeConfirmation() {
    var old_element = document.querySelector('section.ins-age-confirmation__actions div.ins-age-confirmation__button--confirm a.ins-control--button');
    if (old_element && old_element.getAttribute('href') !== '') {
        old_element.setAttribute('href', '')
        var new_element = old_element.cloneNode(true);
        old_element.parentNode.replaceChild(new_element, old_element);
        new_element.addEventListener("click", function() {
            const te = 30;
            const B = 1440 * 60 * 1e3;
            localStorage.setItem("ec-age-verification-status", ""+(Date.now() + te * B));
        }, false);
    }
}

function translateCheckoutNotice() {
    log('translateCheckoutNotice');
    if ('EN' === getCustomerLng()) {
        document.querySelectorAll('.adb_nl').forEach(function (p) {
            if (p.style.display !== 'none') {
                p.setAttribute('style', 'display: none !important');
            }
        });
    } else {
        document.querySelectorAll('.adb_en').forEach(function (p) {
            if (p.style.display !== 'none') {
                p.setAttribute('style', 'display: none !important');
            }
        });
    }
}

function showCouponBlock() {
    log('showCouponBlock');
    document.querySelectorAll('div.ec-cart__discount').forEach(function (p) {
        if (p.className !== 'ec-cart__discount--focus ec-cart-coupon--focus') {
            p.className = 'ec-cart__discount--focus ec-cart-coupon--focus';
        }
    });
}

function addDeliveryInfoLink() {
    log('addDeliveryInfoLink');

    // show link to shipping cost in cart side banner
    const cartSidebar = document.querySelector('div.ec-cart__sidebar-inner:not(:has(div#deliveryInfoSidebar))');
    if (cartSidebar) {
        const lngTxt = getCustomerLng();
        if ('EN' === lngTxt) {
            cartSidebar.insertAdjacentHTML('beforeend', '<div id="deliveryInfoSidebar"><span>View the <a class="ec-link" target="_blank" href="/order-info">Delivery & order information</a></span></div>');
        } else {
            cartSidebar.insertAdjacentHTML('beforeend', '<div id="deliveryInfoSidebar"><span>Bekijk de <a class="ec-link" target="_blank" href="/order-info">Verzend & bestel informatie</a></span></div>');
        }
    }
}

function addTitleAttribute() {
    log('addTitleAttribute');
    document.querySelectorAll('.grid__categories .grid-category__title-inner').forEach(function (p) {
        if (!p.hasAttribute("title")) {
            p.setAttribute("title", p.textContent.trim());
        }
    });
}

function renameBuyButtonToPreorder() {
    log('renameBuyButtonToPreorder');
    document.querySelectorAll('.grid__products .grid-product').forEach(function (p) {
        let buttonTextEl = p.querySelector('.grid__products .grid-product .form-control__button-text');
        if (buttonTextEl) {
            const lng = getCustomerLng();
            let btnTxt = 'Pre-order';
            let priceEl = p.querySelector('.grid-product__price-value.ec-price-item');
            if (priceEl && (priceEl.textContent === '€ 0,00' || priceEl.textContent.startsWith('Max '))) {
                log(priceEl.textContent);
                if ('EN' === lng) {
                    btnTxt = 'Reserve'
                } else {
                    btnTxt = 'Reserveer'
                }
            }
            if (buttonTextEl.textContent !== btnTxt) {
                let labelEl = p.querySelector('.grid-product__label');
                if (labelEl &&
                    labelEl.className.indexOf('grid-product__label--') >= 0 &&
                    labelEl.className.indexOf('grid-product__label--Nieuw') < 0 &&
                    labelEl.className.indexOf('grid-product__label--New') < 0 &&
                    labelEl.className.indexOf('grid-product__label--Last-one') < 0 &&
                    labelEl.className.indexOf('grid-product__label--American-Beer-Day') < 0 &&
                    labelEl.className.indexOf('grid-product__label--Intl-Stout-Day') < 0 &&
                    labelEl.className.indexOf('grid-product__label--Laatste') < 0) {
                    buttonTextEl.innerHTML = btnTxt;
                }
            }
        }
    });
}

function translateDeliveryInfoTable() {
    log('translateDeliveryInfoTable');
    let countrySelectorEn = document.querySelector('#del_cntry_en');
    let countrySelectorNl = document.querySelector('#del_cntry_nl');
    let countrySelectorEnTxt = document.querySelector('#del_cntry span.en');
    let countrySelectorNlTxt = document.querySelector('#del_cntry span.nl');
    if ('EN' === getCustomerLng()) {
        document.querySelectorAll('div.del_info_table span.en').forEach(function (p) {
            if (p.style.display !== 'inline') {
                p.setAttribute('style', 'display: inline !important');
                p.parentElement.querySelector('span.nl').setAttribute('style', 'display: none !important');
            }
        });
        if (countrySelectorNl) {
            countrySelectorNl.setAttribute('style', 'display: none !important');
        }
        if (countrySelectorNlTxt) {
            countrySelectorNlTxt.setAttribute('style', 'display: none !important');
        }
        if (countrySelectorEn) {
            countrySelectorEn.setAttribute('style', 'display: inline-block !important');
            countrySelectorEn.onchange = function(){
                filterCountry(this.value);
            };
        }
    } else {
        if (countrySelectorEn) {
            countrySelectorEn.setAttribute('style', 'display: none !important');
        }
        if (countrySelectorEnTxt) {
            countrySelectorEnTxt.setAttribute('style', 'display: none !important');
        }
        if (countrySelectorNl) {
            countrySelectorNl.setAttribute('style', 'display: inline-block !important');
            countrySelectorNl.onchange = function(){
                filterCountry(this.value);
            };
        }
    }
}

function getCustomerLng() {
    if (currentLanguage) {
        return currentLanguage;
    }
    const lngElement = document.querySelector('a.ins-header__language-link--active');
    if (lngElement) {
        currentLanguage = lngElement.textContent.trim();
    } else {
        currentLanguage = 'NL';
    }
    return currentLanguage;
}

function processProductPage(toScroll) {
    if (document.querySelector('.ecwid-productBrowser-ProductPage')) {
        addCouponInfo(toScroll);
        soonLabel();
        processProductTitle();
        processAttributes();
        processLeeggoed();
    }
}

function processLeeggoed() {
    const leeggoedEl2 = document.querySelector('p.leeggoed2');
    const leeggoedEl = document.querySelector('p.leeggoed');
    if (!leeggoedEl2) {
        if (leeggoedEl) {
            const leeggoedImgEl = leeggoedEl.nextElementSibling.firstChild;
            if (leeggoedImgEl) {
                const txt = leeggoedImgEl.outerHTML;
                if (txt.indexOf('<img') === 0) {
                    let imgWrapperEl = document.querySelector('div.details-gallery__main-image-wrapper');
                    if (imgWrapperEl) {
                        imgWrapperEl.insertAdjacentHTML('beforeend', '<p class="leeggoed2" style="display:inline-flex">' + leeggoedImgEl.outerHTML + '</p>');
                    }
                }
            }
        }
    } else if (!leeggoedEl) {
        leeggoedEl2.remove();
    }
}

function processProductBrowserPage() {
    if (document.querySelector('.ecwid-productBrowser:not(.ecwid-productBrowser-CartPage):not(.ecwid-productBrowser-ElmCheckoutShippingAddressPage):not(.ecwid-productBrowser-CheckoutPaymentDetailsPage):not(.ecwid-productBrowser-ElmCheckoutDeliveryPage)')) {
        processExpectedLabels();
        moveSubtitle();
        addTitleAttribute();
        renameBuyButtonToPreorder();
    }
}

function processCartPage() {
    if (document.querySelector('.ecwid-productBrowser-CartPage')
        || document.querySelector('.ecwid-productBrowser-ElmCheckoutShippingAddressPage')
        || document.querySelector('.ecwid-productBrowser-CheckoutPaymentDetailsPage')
        || document.querySelector('.ecwid-productBrowser-ElmCheckoutDeliveryPage')) {
        Ecwid.Cart.get(function(cart){
            validateCartLimit(cart);
        });
        translateCheckoutNotice();
        addDeliveryInfoLink();
        showCouponBlock();
        setServicePointWarnings();
    }
    if (document.querySelector('.ecwid-productBrowser-ElmCheckoutShippingAddressPage')) {
        removeCountries();
    } else {
        showDeliveryInfo('');
    }
}

function removeCountries() {
    var selectElement = document.querySelector("div.form-control--type-country select");
    if (!selectElement) {
        showDeliveryInfo('PICKUP');
    }
    if (selectElement && selectElement.selectedIndex >= 0) {
        showDeliveryInfo(selectElement.options[selectElement.selectedIndex].value);
    }
    if (selectElement && !selectElement.hasAttribute('listener')) {
        selectElement.addEventListener('change', function (e) {
            showDeliveryInfo(e.target.value);
        });
        selectElement.setAttribute('listener', true);
        for (var i = 0; i < selectElement.length; i++) {
            var optionElement = selectElement.options[i];
            if (!optionElement.hasAttribute('disabled') &&
                optionElement.value &&
                optionElement.value !== '' &&
                optionElement.value.length <= 3 &&
                countries.indexOf(optionElement.value) < 0) {
                optionElement.setAttribute('disabled', true);
                optionElement.setAttribute('style', 'display: none !important');
            }
        }
    }
}

function showDeliveryInfo(countryCode) {
    let infoElement = document.querySelector('div#deliveryInfoSidebar div#deliveryInfo');
    if (!countryCode || countryCode === '') {
        if (infoElement) {
            infoElement.remove();
        } else {
            return;
        }
    }
    if (countryCode === 'PICKUP' || countries.indexOf(countryCode) >= 0) {
        const element = document.querySelector('div#deliveryInfoSidebar');
        if (element) {
            if (infoElement) {
                if (infoElement.getAttribute("country") === countryCode) {
                    return;
                } else {
                    infoElement.remove();
                }
            }
            const lngTxt = getCustomerLng();
            let minOrder = 1;
            let freeShip = 75;
            if (countryCode === 'PICKUP') {
                minOrder = 1;
                freeShip = 0;
            } else if (countryCode !== 'NL' && countryCode !== 'BE') {
                minOrder = 40;
                freeShip = 200;
            }
            const total = Number(document.querySelector('span.ec-cart-summary__total').textContent.split('(')[0].replace('€', '').replace(',','.').trim());
            let minColor = 'red';
            if (total >= minOrder) {
                minColor = 'green';
            }
            let freeColor = 'black';
            if (total >= freeShip) {
                freeColor = 'green';
            }
            let newHtml = '<div id="deliveryInfo" country="' + countryCode + '">';
            if ('EN' === lngTxt) {
                newHtml += '<div>Minimum order: <span style="color: ' + minColor + '">€ ' + minOrder + '</span></div>';
                if (freeShip !== 0) {
                    newHtml += '<div>Order over <span style="color: ' + freeColor + '">€ ' + freeShip + '</span>: <span style="color: ' + freeColor + '">Free</span> shipment</div>';
                }
            } else {
                newHtml += '<div>Minimum bestelling: <span style="color: ' + minColor + '">€ ' + minOrder + '</span></div>';
                if (freeShip !== 0) {
                    newHtml += '<div>Bestelling boven <span style="color: ' + freeColor + '">€ ' + freeShip + '</span>: <span style="color: ' + freeColor + '">Gratis</span> levering</div>';
                }
            }
            newHtml += '</div>';
            element.lastElementChild.insertAdjacentHTML('beforebegin', newHtml);
        }

    }
}

function processInfoPages() {
    let pElement = document.querySelector('#tile-cover-HaXq6F h1.ins-tile__headline > span');
    if (pElement) {
        if ('EN' === getCustomerLng()) {
            pElement.setAttribute('title', 'Craftbeer for your pleasure!');
        } else {
            pElement.setAttribute('title', 'Craftbier voor úw plezier!');
        }
    }
    /*
    Laatste : #C758C7
    Nieuw: #FCA72
    Other: #F35A66
    */
    document.querySelectorAll('div.ins-tile__product-image div.ins-tile__product-label').forEach(function(it) {
        const ribbon = it.querySelector('span')?.textContent;
        if (ribbon) {
            let bColor = '#F35A66';
            if (ribbon === 'Laatste' || ribbon === 'Last one') {
                bColor = '#C758C7';
            } else if (ribbon === 'Nieuw' || ribbon === 'New') {
                bColor = '#FCA726';
            }
            it.style.backgroundColor = bColor;
            it.style.color = '#FFFFFF';
        }
    });

    // main image
    if (document.querySelector('#tile-cover-HaXq6F div.ins-tile__image')) document.querySelector('#tile-cover-HaXq6F div.ins-tile__image').onclick = function() {window.location = 'products/alle-bieren';}
    if (document.querySelector('#tile-cover-HaXq6F div.ins-tile__animated')) document.querySelector('#tile-cover-HaXq6F div.ins-tile__animated').onclick = function() {window.location = 'products/alle-bieren';}
    // packs
    if (document.querySelector('#tile-category-products-QTXrLB div.ins-tile__body')) document.querySelector('#tile-category-products-QTXrLB div.ins-tile__body').onclick = function() {window.location = 'products/packs';}
    // newly
    if (document.querySelector('#tile-category-products-jfRyHA div.section__animation')) document.querySelector('#tile-category-products-jfRyHA div.section__animation').onclick = function() {window.location = 'products/verwacht';}

    if (document.querySelector('div.del_info_table')) {
        translateDeliveryInfoTable();
    }
    document.querySelectorAll('#tile-category-collection-m4p4Gb div.ins-tile__category-content').forEach(function(it) {
        const el = it.querySelector('span.ins-tile__category-product-count');
        if (!el) {
            let txt = 'Producten: 0';
            if ('EN' === getCustomerLng()) {
                txt = 'Products: 0';
            }
            it.querySelector('p.ins-tile__category-name').insertAdjacentHTML('afterend', '<span class="ins-tile__category-product-count">' + txt + '</span>');
        }
    });
}

function log(txt) {
    // if (debug) {
    //     console.log(txt);
    // }
}
function processHeader() {
    const headerDiv = document.querySelector("#tile-header-fcHJMd");
    if (headerDiv) {
        let announcementsHeight = 0;

        const pos = "-" + (announcementsHeight + document.querySelector(".ins-tile--header .ins-header__row:nth-child(1)").offsetHeight) + "px";
        let prevScrollPos = window.scrollY;
        let headerBottom = headerDiv.offsetTop + headerDiv.offsetHeight + announcementsHeight;

        window.onscroll = function () {
            let currentScrollPos = window.scrollY;
            if (Math.abs(prevScrollPos - currentScrollPos) <= 5) return;

            /* if we're scrolling up, or we haven't passed the header,
               show the header at the top */
            if (prevScrollPos > currentScrollPos || currentScrollPos < headerBottom) {
                headerDiv.style.top = "0";
            } else {
                /* otherwise we're scrolling down & have passed the header so hide it */
                headerDiv.style.top = pos;
            }

            prevScrollPos = currentScrollPos;
        }
    }
}

function setServicePointWarnings() {
    if ('EN' === getCustomerLng()) {
        setServicePointWarning('BPost-postpunt-levering002fpostal-point-delivery', '<span>!! Make sure you select a </span><img src="https://hopincraftbier.github.io/bpost.svg" height="40px" width="40px" style="margin:0 5px;max-height:25px;max-width:56px;display:inline;"><span>&nbsp;<strong>BPost service point</strong>, otherwise delivery may be delayed !!</span>')
        setServicePointWarning('PostNL-postpunt-levering002fpostal-point-delivery', '<span>!! Make sure you select a </span><img src="https://hopincraftbier.github.io/postnl.svg" height="25px" width="25px" style="margin:0 5px;max-height:25px;max-width:56px;display:inline;"><span>&nbsp;<strong>PostNL service point</strong>, otherwise delivery may be delayed !!</span>')
        setServicePointWarning('DPD-postpunt-levering002fpostal-point-delivery', '<span>!! Make sure you select a </span><img src="https://hopincraftbier.github.io/DPD.png" height="25px" width="56px" style="margin:0 5px;max-height:25px;max-width:56px;display:inline;"><span>&nbsp;<strong>service point</strong>, otherwise delivery may be delayed !!</span>')
    } else {
        setServicePointWarning('BPost-postpunt-levering002fpostal-point-delivery', '<span>!! Zorg ervoor dat u een </span><img src="https://hopincraftbier.github.io/bpost.svg" height="40px" width="40px" style="margin:0 5px;max-height:25px;max-width:56px;display:inline;"><span>&nbsp;<strong>BPost-servicepunt</strong>&nbsp;selecteert, anders kan de levering vertraging oplopen !!</span>')
        setServicePointWarning('PostNL-postpunt-levering002fpostal-point-delivery', '<span>!! Zorg ervoor dat u een </span><img src="https://hopincraftbier.github.io/postnl.svg" height="25px" width="25px" style="margin:0 5px;max-height:25px;max-width:56px;display:inline;"><span>&nbsp;<strong>PostNL-servicepunt</strong>&nbsp;selecteert, anders kan de levering vertraging oplopen !!</span>')
        setServicePointWarning('DPD-postpunt-levering002fpostal-point-delivery', '<span>!! Zorg ervoor dat u een </span><img src="https://hopincraftbier.github.io/DPD.png" height="25px" width="56px" style="margin:0 5px;max-height:25px;max-width:56px;display:inline;"><span>&nbsp;<strong>service point</strong>&nbsp;selecteert, anders kan de levering vertraging oplopen !!</span>')
    }
    document.querySelectorAll('div.ec-cart-step__section label.ec-radiogroup__item div.ec-radiogroup__title').forEach(function(it) {
        let origTitleTxt = it.innerHTML;
        let titleTxt = origTitleTxt.replace('BPost ', '<img src="https://hopincraftbier.github.io/bpost.svg" height="40px" width="40px" style="margin:0;max-height:40px;max-width:40px;display:inline;">&nbsp;')
            .replace('PostNL ', '<img src="https://hopincraftbier.github.io/postnl.svg" height="25px" width="25px" style="margin:0;max-height:25px;max-width:25px;display:inline;">&nbsp;')
            .replace('DPD ', '<img src="https://hopincraftbier.github.io/DPD.png" height="25px" width="56px" style="margin:0;max-height:25px;max-width:56px;display:inline;">&nbsp;');

        if (origTitleTxt !== titleTxt) {
            it.innerHTML = titleTxt;
            it.setAttribute('style', 'display: flex !important');
        }
    });
}

function setServicePointWarning(cls, txt) {
    const selector = 'div.ec-cart-step--delivery label.ec-radiogroup__item--' + cls + ':not(.ec-radiogroup__item--disabled)';
    const x = document.querySelector(selector);
    if (x) {
        let pEl = x.querySelector(selector + ' div.ec-radiogroup__text div div span');
        if (pEl) {
            if (x.classList.contains('ec-radiogroup__item--checked') && pEl.parentElement.style.color !== '#eb5454') {
                pEl.parentElement.style.color = '#eb5454';
            }
            if (!x.classList.contains('ec-radiogroup__item--checked') && pEl.parentElement.style.color !== 'rgb(111, 111, 111)') {
                pEl.parentElement.style.color = 'rgb(111, 111, 111)';
            }
            return;
        }
        log('x ' + x);
        pEl = document.createElement('div');
        pEl.setAttribute('style', 'font-size: 14px !important; margin-bottom: 0 !important;');
        log('classList' + x.classList);
        if (x.classList.contains('ec-radiogroup__item--checked')) {
            pEl.style.color = '#eb5454';
        } else {
            pEl.style.color = 'rgb(111, 111, 111)';
        }

        pEl.innerHTML = txt;

        x.querySelector(selector + ' div.ec-radiogroup__text div').appendChild(pEl);
    }
}

function filterCountry(value) {
    countries.forEach(function(it) {
        let i = document.querySelector("tbody:has(span.fi-"+it.toLowerCase()+")");
        if (i) {
            i.setAttribute('style', 'display: table-row-group !important');
        }
        document.querySelectorAll("div.dpd_info span.dpd-"+it.toLowerCase()).forEach(function(it2) {
            it2.setAttribute('style', 'display: inline !important');
        });
    });
    document.querySelector("div.del_info_table.belned").setAttribute('style', 'display: block !important');
    document.querySelector("#tile-custom-code-kkLSia").setAttribute('style', 'display: block !important');
    document.querySelector("div.del_info_table.other1").setAttribute('style', 'display: block !important');
    document.querySelector("div.del_info_table.other2").setAttribute('style', 'display: block !important');
    document.querySelector("div.del_info_table.other3").setAttribute('style', 'display: block !important');
    document.querySelector("div.del_info_table.other4").setAttribute('style', 'display: block !important');
    document.querySelector("div.del_info_table.other5").setAttribute('style', 'display: block !important');
    if (value === 'be' || value === 'nl') {
        if (value === 'be') {
            let c = "tbody:has(span.fi-nl)";
            document.querySelector(c).setAttribute('style', 'display: none !important');
            c = "tbody:has(span.fi-be)";
            document.querySelector(c).setAttribute('style', 'display: table-row-group !important');
        } else {
            let c = "tbody:has(span.fi-nl)";
            document.querySelector(c).setAttribute('style', 'display: table-row-group !important');
            c = "tbody:has(span.fi-be)";
            document.querySelector(c).setAttribute('style', 'display: none !important');
        }
        document.querySelector("#tile-custom-code-kkLSia").setAttribute('style', 'display: none !important');
        document.querySelector("div.del_info_table.other1").setAttribute('style', 'display: none !important');
        document.querySelector("div.del_info_table.other2").setAttribute('style', 'display: none !important');
        document.querySelector("div.del_info_table.other3").setAttribute('style', 'display: none !important');
        document.querySelector("div.del_info_table.other4").setAttribute('style', 'display: none !important');
        document.querySelector("div.del_info_table.other5").setAttribute('style', 'display: none !important');
    } else if (value !== '-1') {
        countries.forEach(function(it) {
            if (value.toLowerCase() !== it.toLowerCase()) {
                let c = "tbody:has(span.fi-"+it.toLowerCase()+")";
                document.querySelector(c).setAttribute('style', 'display: none !important');
                document.querySelectorAll("div.dpd_info span.dpd-"+it.toLowerCase()).forEach(function(it2) {
                    it2.setAttribute('style', 'display: none !important');
                });
            }
        });
        document.querySelectorAll("div.dpd_info span."+getCustomerLng().toLowerCase()+".dpd-"+value.toLowerCase()).forEach(function(it2) {
            it2.setAttribute('style', 'display: inline !important');
        });

        document.querySelector("div.del_info_table.belned").setAttribute('style', 'display: none !important');
        document.querySelector("#tile-custom-code-kkLSia").setAttribute('style', 'display: block !important');
        document.querySelector("div.del_info_table.other1").setAttribute('style', 'display: block !important');
        document.querySelector("div.del_info_table.other2").setAttribute('style', 'display: block !important');
        document.querySelector("div.del_info_table.other3").setAttribute('style', 'display: block !important');
        document.querySelector("div.del_info_table.other4").setAttribute('style', 'display: block !important');
        document.querySelector("div.del_info_table.other5").setAttribute('style', 'display: block !important');
    }
}


function cleanCategory() {
    document.querySelectorAll('div.grid-product__buy-now').forEach(function(it) {
        it.remove();
    });
    document.querySelectorAll('div.grid-product__label').forEach(function(it) {
        it.remove();
    });
    document.querySelectorAll('div.grid-product__price').forEach(function(it) {
        it.style.marginBottom = "0";
        it.style.paddingBottom = "2px";
    });
    document.querySelectorAll('header.ins-tile--header').forEach(function(it) {
        it.remove();
    });
}

function getMultiplier(cart) {
    const country = cart.shippingPerson && cart.shippingPerson.countryCode;
    const threshold = FREE_SHIPPING_THRESHOLD[country];
    if (!threshold) return 1;
    return Math.max(1, Math.floor(cart.total / threshold) - 1);
}

// productId -> { verpakking, units }
const productInfoCache = new Map();

function validateCartLimit(cart) {
    if (cart.shippingMethod && (cart.shippingMethod === 'Zelf ophalen' || cart.shippingMethod === 'Pick up yourself'
            || cart.shippingMethod === 'Reservaties'  || cart.shippingMethod === 'Reservations')) {
        return;
    }
    const rootEl = document.querySelector('div.ec-form__row--v015hjr, div.ec-cart-step__section--h6x09wd');
    if (!rootEl) {
        return;
    }
    const inputEl = rootEl.querySelector('input');
    if (!inputEl) {
        return;
    }

    const BASE_MAX = 140;
    const WEIGHT = { Blik: 4, Fles: 7 };
    const heaviest = Math.max.apply(null, Object.keys(WEIGHT).map(k => WEIGHT[k]));

    const multiplier = getMultiplier(cart);
    const MAX = BASE_MAX * multiplier;

    Promise.all(cart.items.map(function (it) {
        return getProductInfo(it.product.id).then(function (info) {
            return {
                verpakking: info.verpakking,
                count: it.quantity * info.units
            };
        });
    })).then(function (lines) {
        let blik = 0, fles = 0;

        lines.forEach(function (line) {
            if (line.verpakking === "Blik") blik += line.count;
            else if (line.verpakking === "Fles") fles += line.count;
        });

        const gewicht = blik * WEIGHT.Blik + fles * WEIGHT.Fles;

        if (gewicht > MAX) {
            const excess = gewicht - MAX;

            // how many of each would need to go to close the gap on its own
            const removeBlik = Math.min(blik, Math.ceil(excess / WEIGHT.Blik));
            const removeFles = Math.min(fles, Math.ceil(excess / WEIGHT.Fles));

            const suggestions = [];

            let advies = "";
            if ('EN' === getCustomerLng()) {
                if (removeBlik > 0) suggestions.push(removeBlik + " can" + (removeBlik === 1 ? "" : "s"));
                if (removeFles > 0) suggestions.push(removeFles + " bottle" + (removeFles === 1 ? "" : "s"));
                if (suggestions.length) {
                    advies = " Remove at least " + suggestions.join(" or ") + " to get below the limit.";
                    const el = rootEl.querySelector('label');
                    if (el && !el.classList.contains('advies')) {
                        el.textContent = el.textContent + advies;
                        el.classList.add('advies');
                    }
                }
            } else {
                if (removeBlik > 0) suggestions.push(removeBlik + " blik" + (removeBlik === 1 ? "" : "ken"));
                if (removeFles > 0) suggestions.push(removeFles + " fles" + (removeFles === 1 ? "" : "sen"));
                if (suggestions.length) {
                    advies = " Verwijder minstens " + suggestions.join(" of ") + " om onder de limiet te komen.";
                    const el = rootEl.querySelector('label');
                    if (el && !el.classList.contains('advies')) {
                        el.textContent = el.textContent + advies;
                        el.classList.add('advies');
                    }
                }
            }

            if (inputEl.checked !== false) {
                rootEl.setAttribute('style', 'display: block !important');
                inputEl.click();
            }
        } else {
            if (inputEl.checked !== true) {
                rootEl.setAttribute('style', 'display: none !important');
                inputEl.click();
            }
        }
    }).catch(function (err) {
        console.log("Verpakking lookup failed", err);
    });
}
