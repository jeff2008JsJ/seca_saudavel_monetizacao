package com.secasaudavel.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class LinkPolicyTest {

    private final LinkPolicy policy = new LinkPolicy(
            "https://secasaudavel.com.br/", "https://seca-saudavel-monetizacao.onrender.com/");

    @Test
    public void siteLinksStayInApp() {
        assertEquals(LinkPolicy.Target.IN_APP, policy.targetFor("https://secasaudavel.com.br/termos"));
        assertEquals(LinkPolicy.Target.IN_APP, policy.targetFor("https://secasaudavel.com.br/?assinatura=retorno"));
    }

    @Test
    public void mercadoPagoCheckoutStaysInApp() {
        assertEquals(LinkPolicy.Target.IN_APP, policy.targetFor("https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=1"));
        assertEquals(LinkPolicy.Target.IN_APP, policy.targetFor("https://http2.mlstatic.com/frontend-assets/x.js"));
    }

    @Test
    public void otherSitesAndSchemesOpenExternally() {
        assertEquals(LinkPolicy.Target.EXTERNAL, policy.targetFor("https://www.youtube.com/results?search_query=agachamento"));
        assertEquals(LinkPolicy.Target.EXTERNAL, policy.targetFor("mailto:contato@example.com"));
        assertEquals(LinkPolicy.Target.EXTERNAL, policy.targetFor("intent://checkout#Intent;scheme=mercadopago;end"));
        assertEquals(LinkPolicy.Target.EXTERNAL, policy.targetFor("http://secasaudavel.com.br/"));
        assertEquals(LinkPolicy.Target.EXTERNAL, policy.targetFor("https://fakemercadopago.com/"));
    }

    @Test
    public void onlyHttpsSiteUrlsAreAcceptedAsDeepLinks() {
        assertTrue(policy.isSiteUrl("https://secasaudavel.com.br/?reset=abc"));
        assertFalse(policy.isSiteUrl("https://evil.example.com/"));
        assertFalse(policy.isSiteUrl("http://secasaudavel.com.br/"));
    }

    @Test
    public void oldAddressLinksMoveToTheSiteAddress() {
        assertEquals("https://secasaudavel.com.br/?assinatura=retorno",
                policy.toSiteUrl("https://seca-saudavel-monetizacao.onrender.com/?assinatura=retorno"));
        assertEquals("https://secasaudavel.com.br/?resetToken=a%2Bb#x",
                policy.toSiteUrl("https://Seca-Saudavel-Monetizacao.onrender.com/?resetToken=a%2Bb#x"));
        assertEquals("https://secasaudavel.com.br/", policy.toSiteUrl("https://seca-saudavel-monetizacao.onrender.com"));
        assertNull(policy.toSiteUrl("http://seca-saudavel-monetizacao.onrender.com/"));
        assertNull(policy.toSiteUrl("https://secasaudavel.com.br/termos"));
        assertNull(policy.toSiteUrl("https://evil.onrender.com/"));
    }
}
