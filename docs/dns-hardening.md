# izdemo.com — DNS hardening (manual)

Code cannot set DNS. Apply these records at your DNS host (Vercel / Cloudflare / registrar):

## If the domain does **not** send mail
```
TXT  @     "v=spf1 -all"
TXT  _dmarc  "v=DMARC1; p=reject; rua=mailto:info@izdencreative.com; adkim=s; aspf=s"
```

## CAA (keep certificate issuers locked)
```
CAA  @  0 issue "letsencrypt.org"
CAA  @  0 issue "pki.goog"
CAA  @  0 issuewild "letsencrypt.org"
```

## Notes
- Do not publish open SPF (`+all`) or DMARC `p=none` in production.
- DKIM only needed if you actually send mail from @izdemo.com.
