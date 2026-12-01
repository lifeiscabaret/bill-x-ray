# Deploying Bill X-Ray

This runbook is for the person who puts the app online. It follows D-018 as changed by
D-026: only the built `dist/` folder is uploaded, by a person, to the company AWS account,
and the site is served at https://bx.sedaily.ai through CloudFront. The site stays up until
the award announcement, 2027-02-04 KST.

**Agents never sign up, log in or upload.** Every step that needs a person is marked
**(person)**. Agents may prepare files and run the checks in step 1, nothing more.

Roles are named A and B, as in the rest of the repository. Write a role, never a personal
name, in any record of this work.

## What you need

- **(person)** The AWS CLI v2, signed in to the company AWS account with rights to S3,
  CloudFront, the certificate list in `us-east-1` and the Route 53 zone of `sedaily.ai`.
- Node 22 and the repository checked out on `main`, with no uncommitted changes
  (`git status` prints nothing).
- Read access to the private research folder, which lies outside this repository. It holds
  the extra-patterns file that `check:dist` needs (step 1).
- A second person, who is not the one uploading, for step 5.

## 1. Run the checks that must all exit 0

Run these from the repository root, one at a time, in this order. Stop at the first
non-zero exit and fix the cause before going on. Do not upload anything while one fails.

```powershell
npm test
npm run validate:data
npm run check:copy
npm run check:repo
npm run build
npm run check:dist
```

Two of them need the private research folder, which is never inside the repository:

- `validate:data` skips its personal-name check unless it knows the folder. Set
  `$env:BILLXRAY_RESEARCH_DIR` to the folder before running it.
- `check:dist` must run with the extra-patterns file from that folder. Set
  `$env:BILLXRAY_DIST_PATTERNS` to the file before running it. The script refuses a file
  inside the repository. Without it the check is weaker: it cannot look for other
  outlets' sentences, personal names or retired brand names.

Clear both variables afterwards (`Remove-Item Env:BILLXRAY_DIST_PATTERNS`).

Then check three more things:

- `git check-ignore dist/index.html` prints a line. `dist/` stays out of git.
- The `dist/` folder holds `index.html` and an `assets/` folder, and no file ending in
  `.map`.
- Write down the commit you built from (`git log -1 --format=%H`) and the
  `index.html sha256` line that `check:dist` printed. Step 2 and step 5 use them.

**(person)** If any sample case carries promise data from the existing promise-tracking
service, confirm that the "Pre-existing work" section of the README says so before you go
on (D-019). If it does not, stop and tell the product owner. Do not edit the README
yourself.

## 2. (person) Internal sign-off

The product owner, or the person the company names, signs off in writing. Record it as a
**new line at the end of `docs/DECISIONS.md`**, in the same form as the lines above it:
the next free `D-` number, the date, `approved`, and one sentence saying what was
approved. Include the commit from step 1, the `index.html` hash from step 1 and the role
that ran the checks. Commit that line like any other change.

Do not upload before this line exists.

## 3. (person) Keep the last good build

Before each upload, copy the current `dist/` folder to a folder **outside the repository**,
named with the date and the commit. Keep every copy until the site comes down. The newest
copy that was live without problems is the one to restore if an upload goes wrong
(see "Rolling back").

## 4. (person) Upload only `dist/`

The site is a private S3 bucket that only one CloudFront distribution can read, the same
set-up as the ATLAS Lineage demo. Do not turn on a firewall, access logs, analytics or any
other option that the account offers.

The first upload also creates these resources, once:

- An S3 bucket `bill-x-ray-demo-<account id>` in `ap-northeast-2`, with Block Public Access
  on and object ownership enforced for the bucket owner.
- An origin access control and a CloudFront distribution with the alternate domain name
  `bx.sedaily.ai`, the company `*.sedaily.ai` certificate from `us-east-1`, the managed
  `CachingOptimized` cache policy and `SecurityHeadersPolicy` response headers policy,
  `PriceClass_200`, HTTP/2 and HTTP/3, no WAF, no logging, and an error response that answers
  a 403 from the bucket with `/index.html` and status 404.
- A bucket policy that lets only that distribution read objects (`s3:GetObject` with an
  `AWS:SourceArn` condition).
- Route 53 `A` and `AAAA` alias records for `bx.sedaily.ai`, added with the `CREATE` action,
  which fails instead of replacing a record that already exists. Never use `UPSERT` in this
  zone: the records of other services are in it.
- Tags on the bucket and the distribution: `Service=bill-x-ray`, `Project=Bill-X-Ray`,
  `ServiceName=Bill-X-Ray`, `CostCenter=sedaily-ai`, `Environment=prod`.

Every upload, the first one included, then does three things:

1. Upload the files in `assets/` with `Cache-Control: public, max-age=31536000, immutable`.
   Their names change with every build, so a long cache is safe.
2. Upload `index.html` last, with `Cache-Control: no-cache`.
3. Clear the CloudFront cache with an invalidation of `/*`, and wait until the distribution
   reports `Deployed`.

Set each file's content type yourself (`text/html; charset=utf-8`, `text/javascript`,
`text/css`). The AWS CLI on Windows can take a wrong type from the system settings, and a
browser refuses a module script that is not served as JavaScript.

The live address is https://bx.sedaily.ai/. Copy it into the sign-off record (step 8).

### Updating the site

Once the resources exist, any team member with access to the company AWS account can put a
new build online. Run step 1 first, keep a copy (step 3), and afterwards have someone else do
steps 5 and 6 and keep the record of step 8. From the repository root, on macOS or Linux:

```bash
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
BUCKET="bill-x-ray-demo-$ACCOUNT"
DIST_ID=$(aws cloudfront list-distributions --query "DistributionList.Items[?Aliases.Items[0]=='bx.sedaily.ai'].Id" --output text)
aws s3 cp dist/assets "s3://$BUCKET/assets" --recursive --exclude "*" --include "*.js" --content-type "text/javascript; charset=utf-8" --cache-control "public, max-age=31536000, immutable"
aws s3 cp dist/assets "s3://$BUCKET/assets" --recursive --exclude "*" --include "*.css" --content-type "text/css; charset=utf-8" --cache-control "public, max-age=31536000, immutable"
aws s3 cp dist/index.html "s3://$BUCKET/index.html" --content-type "text/html; charset=utf-8" --cache-control "no-cache"
INV=$(aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" --query Invalidation.Id --output text)
aws cloudfront wait invalidation-completed --distribution-id "$DIST_ID" --id "$INV"
```

In PowerShell the same commands work with `$ACCOUNT = aws sts ...` in place of
`ACCOUNT=$(aws sts ...)`, and likewise for `BUCKET`, `DIST_ID` and `INV`. If a build puts a
file type other than `.js` and `.css` into `assets/`, add one `aws s3 cp` line for it with
its content type. Old asset files stay in the bucket; they are small and harmless.

## 5. (person, a different person) Check the live page

Do this right after every upload, and every time the site is uploaded again. The person
who uploaded does not do it.

1. Fetch the live HTML, search it and hash it:

   ```powershell
   curl.exe -s --max-time 30 -o live.html https://bx.sedaily.ai/
   Select-String -Path live.html -SimpleMatch -Pattern "beacon.min.js", "cloudflareinsights"
   (Get-FileHash live.html -Algorithm SHA256).Hash
   ```

   The second command must print nothing. CloudFront adds no script, so a match means the
   build itself carries one: take the site down (step 7) and tell the product owner.
2. The hash must equal the `index.html sha256` of step 1. If it differs, the cache may still
   hold the previous page: wait for the invalidation to finish and fetch again. If it still
   differs, stop and find out why before giving the address to anyone.

Write the result and the role of the person who checked in the sign-off record.

## 6. (person) Look at the live site

In a private browser window, with the browser's developer tools open on the **Network**
tab:

- The only host you see is the live address. A request to any other host is a failure.
  Opening a source link yourself is the one exception, and that request goes from the
  source page, not from this site.
- At a 360 px wide window and at desktop width, the scan screen shows the same content and
  works.
- There is no login, no password and no sign-up prompt.
- A case whose evidence is missing or whose date is wrong shows "Not verified" or the
  matching unverified state, never a confirmed link or "in effect".

## 7. Keeping the site up

The site stays up until **2027-02-04 KST**. Fill in these two lines in the sign-off record
before the first upload:

- Opens the live address once a week and checks that it loads: ______ (role A or B)
- Can take the site down, and has the company AWS access to do it: ______ (role A or B)

A personal name may go only into a record the company keeps outside this repository.

To take the site down, **(person)** open the CloudFront console, select the distribution
whose alternate domain name is `bx.sedaily.ai`, and choose **Disable**. This can be undone by
enabling it again. Do not delete the distribution, the bucket or the DNS records before
2027-02-04 KST unless the product owner says so.

## Rolling back

To go back to the last good build, **(person)** upload the saved copy from step 3 the same
way as in step 4 (the files in `assets/`, then `index.html`, then the invalidation), then
repeat step 5 and step 6. The bucket keeps no earlier versions, so the saved copies are the
only way back.

## 8. Sign-off record

Keep one record per upload, as lines added to `docs/DECISIONS.md` or in a note the company
keeps outside the repository. Each record has:

- Date and time (KST) of the upload.
- Commit and `index.html` hash from step 1.
- Role that ran the checks in step 1, and role that uploaded.
- Live address.
- Step 5 result and the role of the person who checked.
- Step 6 result and the role of the person who checked.
- Where the saved copy from step 3 is kept.

Never put an account name, an email address, a key or a computer path in this record. In a
record kept in this repository, never put a personal name either.
