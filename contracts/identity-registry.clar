(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PUBLIC-KEY u101)
(define-constant ERR-INVALID-NAME u102)
(define-constant ERR-INVALID-EMAIL u103)
(define-constant ERR-INVALID-BIO u104)
(define-constant ERR-INVALID-AVATAR u105)
(define-constant ERR-IDENTITY-ALREADY-EXISTS u106)
(define-constant ERR-IDENTITY-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-VERIFICATION-LEVEL u110)
(define-constant ERR-INVALID-STATUS u111)
(define-constant ERR-UPDATE-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-PARAM u113)
(define-constant ERR-MAX-IDENTITIES-EXCEEDED u114)
(define-constant ERR-INVALID-COUNTRY u115)
(define-constant ERR-INVALID-AGE u116)
(define-constant ERR-INVALID-GENDER u117)
(define-constant ERR-INVALID-LOCATION u118)
(define-constant ERR-INVALID-LANGUAGE u119)
(define-constant ERR-INVALID-ROLE u120)

(define-data-var next-identity-id uint u0)
(define-data-var max-identities uint u1000000)
(define-data-var registration-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map identities
  uint
  {
    public-key: (buff 33),
    name: (string-ascii 50),
    email: (string-ascii 100),
    bio: (string-utf8 500),
    avatar: (string-ascii 256),
    created-at: uint,
    updated-at: uint,
    owner: principal,
    verification-level: uint,
    status: bool,
    country: (string-ascii 50),
    age: uint,
    gender: (string-ascii 20),
    location: (string-ascii 100),
    language: (string-ascii 20),
    role: (string-ascii 50)
  }
)

(define-map identities-by-principal
  principal
  uint)

(define-map identities-by-public-key
  (buff 33)
  uint)

(define-map identity-updates
  uint
  {
    update-name: (string-ascii 50),
    update-email: (string-ascii 100),
    update-bio: (string-utf8 500),
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-identity (id uint))
  (map-get? identities id)
)

(define-read-only (get-identity-updates (id uint))
  (map-get? identity-updates id)
)

(define-read-only (get-identity-by-principal (user principal))
  (map-get? identities-by-principal user)
)

(define-read-only (get-identity-by-public-key (pubkey (buff 33)))
  (map-get? identities-by-public-key pubkey)
)

(define-private (validate-public-key (key (buff 33)))
  (if (is-eq (len key) u33)
      (ok true)
      (err ERR-INVALID-PUBLIC-KEY))
)

(define-private (validate-name (name (string-ascii 50)))
  (if (and (> (len name) u0) (<= (len name) u50))
      (ok true)
      (err ERR-INVALID-NAME))
)

(define-private (validate-email (email (string-ascii 100)))
  (if (<= (len email) u100)
      (ok true)
      (err ERR-INVALID-EMAIL))
)

(define-private (validate-bio (bio (string-utf8 500)))
  (if (<= (len bio) u500)
      (ok true)
      (err ERR-INVALID-BIO))
)

(define-private (validate-avatar (avatar (string-ascii 256)))
  (if (<= (len avatar) u256)
      (ok true)
      (err ERR-INVALID-AVATAR))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-verification-level (level uint))
  (if (<= level u5)
      (ok true)
      (err ERR-INVALID-VERIFICATION-LEVEL))
)

(define-private (validate-country (country (string-ascii 50)))
  (if (<= (len country) u50)
      (ok true)
      (err ERR-INVALID-COUNTRY))
)

(define-private (validate-age (age uint))
  (if (and (>= age u18) (<= age u120))
      (ok true)
      (err ERR-INVALID-AGE))
)

(define-private (validate-gender (gender (string-ascii 20)))
  (if (<= (len gender) u20)
      (ok true)
      (err ERR-INVALID-GENDER))
)

(define-private (validate-location (loc (string-ascii 100)))
  (if (<= (len loc) u100)
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-language (lang (string-ascii 20)))
  (if (<= (len lang) u20)
      (ok true)
      (err ERR-INVALID-LANGUAGE))
)

(define-private (validate-role (role (string-ascii 50)))
  (if (<= (len role) u50)
      (ok true)
      (err ERR-INVALID-ROLE))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-identities (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-identities new-max)
    (ok true)
  )
)

(define-public (set-registration-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set registration-fee new-fee)
    (ok true)
  )
)

(define-public (register-identity
  (public-key (buff 33))
  (name (string-ascii 50))
  (email (string-ascii 100))
  (bio (string-utf8 500))
  (avatar (string-ascii 256))
  (verification-level uint)
  (country (string-ascii 50))
  (age uint)
  (gender (string-ascii 20))
  (location (string-ascii 100))
  (language (string-ascii 20))
  (role (string-ascii 50))
)
  (let (
        (next-id (var-get next-identity-id))
        (current-max (var-get max-identities))
        (authority (var-get authority-contract))
        (user tx-sender)
      )
    (asserts! (< next-id current-max) (err ERR-MAX-IDENTITIES-EXCEEDED))
    (try! (validate-public-key public-key))
    (try! (validate-name name))
    (try! (validate-email email))
    (try! (validate-bio bio))
    (try! (validate-avatar avatar))
    (try! (validate-verification-level verification-level))
    (try! (validate-country country))
    (try! (validate-age age))
    (try! (validate-gender gender))
    (try! (validate-location location))
    (try! (validate-language language))
    (try! (validate-role role))
    (asserts! (is-none (map-get? identities-by-principal user)) (err ERR-IDENTITY-ALREADY-EXISTS))
    (asserts! (is-none (map-get? identities-by-public-key public-key)) (err ERR-IDENTITY-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get registration-fee) tx-sender authority-recipient))
    )
    (map-set identities next-id
      {
        public-key: public-key,
        name: name,
        email: email,
        bio: bio,
        avatar: avatar,
        created-at: block-height,
        updated-at: block-height,
        owner: user,
        verification-level: verification-level,
        status: true,
        country: country,
        age: age,
        gender: gender,
        location: location,
        language: language,
        role: role
      }
    )
    (map-set identities-by-principal user next-id)
    (map-set identities-by-public-key public-key next-id)
    (var-set next-identity-id (+ next-id u1))
    (print { event: "identity-registered", id: next-id })
    (ok next-id)
  )
)

(define-public (update-identity
  (id uint)
  (update-name (string-ascii 50))
  (update-email (string-ascii 100))
  (update-bio (string-utf8 500))
)
  (let ((identity (map-get? identities id)))
    (match identity
      i
        (begin
          (asserts! (is-eq (get owner i) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-name update-name))
          (try! (validate-email update-email))
          (try! (validate-bio update-bio))
          (map-set identities id
            (merge i {
              name: update-name,
              email: update-email,
              bio: update-bio,
              updated-at: block-height
            })
          )
          (map-set identity-updates id
            {
              update-name: update-name,
              update-email: update-email,
              update-bio: update-bio,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "identity-updated", id: id })
          (ok true)
        )
      (err ERR-IDENTITY-NOT-FOUND)
    )
  )
)

(define-public (deactivate-identity (id uint))
  (let ((identity (map-get? identities id)))
    (match identity
      i
        (begin
          (asserts! (is-eq (get owner i) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (get status i) (err ERR-INVALID-STATUS))
          (map-set identities id (merge i { status: false }))
          (print { event: "identity-deactivated", id: id })
          (ok true)
        )
      (err ERR-IDENTITY-NOT-FOUND)
    )
  )
)

(define-public (activate-identity (id uint))
  (let ((identity (map-get? identities id)))
    (match identity
      i
        (begin
          (asserts! (is-eq (get owner i) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (not (get status i)) (err ERR-INVALID-STATUS))
          (map-set identities id (merge i { status: true }))
          (print { event: "identity-activated", id: id })
          (ok true)
        )
      (err ERR-IDENTITY-NOT-FOUND)
    )
  )
)

(define-public (verify-identity (id uint) (level uint))
  (let ((identity (map-get? identities id)))
    (match identity
      i
        (begin
          (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
          (asserts! (is-eq tx-sender (unwrap! (var-get authority-contract) (err ERR-AUTHORITY-NOT-VERIFIED))) (err ERR-NOT-AUTHORIZED))
          (try! (validate-verification-level level))
          (map-set identities id (merge i { verification-level: level }))
          (print { event: "identity-verified", id: id, level: level })
          (ok true)
        )
      (err ERR-IDENTITY-NOT-FOUND)
    )
  )
)

(define-public (get-identity-count)
  (ok (var-get next-identity-id))
)

(define-public (check-identity-existence (user principal))
  (ok (is-some (map-get? identities-by-principal user)))
)