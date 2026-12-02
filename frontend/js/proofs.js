// Guided proof builder: ordered steps plus plausible-but-wrong distractors.
// Each text is { ar, en } and may contain $...$ LaTeX segments.

export const PROOFS = [
  {
    id: 'direct', method: { ar: 'إثبات مباشر', en: 'Direct proof' },
    claim: { ar: 'مجموع عددين صحيحين زوجيين هو عدد زوجي.', en: 'The sum of two even integers is even.' },
    steps: [
      { ar: 'ليكن $a$ و $b$ عددين صحيحين زوجيين.', en: 'Let $a$ and $b$ be even integers.' },
      { ar: 'إذن يوجد عددان صحيحان $k$ و $m$ بحيث $a=2k$ و $b=2m$.', en: 'Then there are integers $k, m$ with $a=2k$ and $b=2m$.' },
      { ar: 'عندئذٍ $a+b=2k+2m=2(k+m)$.', en: 'Then $a+b=2k+2m=2(k+m)$.' },
      { ar: 'وبما أن $k+m$ عدد صحيح، فإن $a+b$ زوجي. ∎', en: 'Since $k+m$ is an integer, $a+b$ is even. ∎' },
    ],
    distractors: [
      { ar: 'ولأن $4+6=10$ زوجي، فالقضية صحيحة دائماً.', en: 'Since $4+6=10$ is even, the claim always holds.',
        why: { ar: 'مثال واحد لا يُثبت قضية عامة.', en: 'One example does not prove a general statement.' } },
      { ar: 'إذن $a+b=2k\\cdot 2m=4km$.', en: 'So $a+b=2k\\cdot 2m=4km$.',
        why: { ar: 'خطأ جبري: المجموع وليس الجداء.', en: 'Algebra slip: that is the product, not the sum.' } },
      { ar: 'ليكن $a=2k$ و $b=2k$ لنفس العدد $k$.', en: 'Let $a=2k$ and $b=2k$ for the same $k$.',
        why: { ar: 'هذا يفقد التعميم: $a$ و $b$ قد يختلفان.', en: 'This loses generality: $a$ and $b$ may differ.' } },
    ],
  },
  {
    id: 'contrapositive', method: { ar: 'إثبات بالعكس الإيجابي', en: 'Proof by contrapositive' },
    claim: { ar: 'إذا كان $n^2$ زوجياً فإن $n$ زوجي.', en: 'If $n^2$ is even then $n$ is even.' },
    steps: [
      { ar: 'نثبت العكس الإيجابي: إذا كان $n$ فردياً فإن $n^2$ فردي.', en: 'We prove the contrapositive: if $n$ is odd then $n^2$ is odd.' },
      { ar: 'ليكن $n=2k+1$ لعدد صحيح $k$.', en: 'Let $n=2k+1$ for some integer $k$.' },
      { ar: 'إذن $n^2=4k^2+4k+1=2(2k^2+2k)+1$.', en: 'Then $n^2=4k^2+4k+1=2(2k^2+2k)+1$.' },
      { ar: 'وبما أن $2k^2+2k$ عدد صحيح، فإن $n^2$ فردي. ∎', en: 'Since $2k^2+2k$ is an integer, $n^2$ is odd. ∎' },
    ],
    distractors: [
      { ar: 'نفرض أن $n$ زوجي، $n=2k$، ونثبت أن $n^2$ زوجي.', en: 'Assume $n$ is even, $n=2k$, and show $n^2$ is even.',
        why: { ar: 'هذا يثبت العكس (converse) لا العكس الإيجابي.', en: 'That proves the converse, not the contrapositive.' } },
      { ar: 'إذن $n^2=(2k+1)^2=4k^2+1$.', en: 'Then $n^2=(2k+1)^2=4k^2+1$.',
        why: { ar: 'نسيت الحد الأوسط $4k$.', en: 'The middle term $4k$ was dropped.' } },
    ],
  },
  {
    id: 'contradiction', method: { ar: 'إثبات بالتناقض', en: 'Proof by contradiction' },
    claim: { ar: '$\\sqrt{2}$ عدد غير نسبي.', en: '$\\sqrt{2}$ is irrational.' },
    steps: [
      { ar: 'نفرض بالتناقض أن $\\sqrt2=\\frac ab$ كسر مختزل ($a,b$ صحيحان ولا عامل مشترك بينهما).', en: 'Suppose, for contradiction, $\\sqrt2=\\frac ab$ in lowest terms.' },
      { ar: 'بالتربيع: $a^2=2b^2$، إذن $a^2$ زوجي.', en: 'Squaring: $a^2=2b^2$, so $a^2$ is even.' },
      { ar: 'إذن $a$ زوجي، أي $a=2c$.', en: 'Hence $a$ is even, say $a=2c$.' },
      { ar: 'بالتعويض: $4c^2=2b^2$ أي $b^2=2c^2$، فـ $b$ زوجي أيضاً.', en: 'Substituting: $4c^2=2b^2$, i.e. $b^2=2c^2$, so $b$ is even too.' },
      { ar: 'إذن $2$ يقسم $a$ و $b$، وهذا يناقض اختزال الكسر. ∎', en: 'So $2$ divides both $a$ and $b$, contradicting lowest terms. ∎' },
    ],
    distractors: [
      { ar: 'بما أن $\\sqrt2=1.41421\\ldots$ لا تنتهي أرقامها، فهو غير نسبي.', en: 'Since $\\sqrt2=1.41421\\ldots$ never seems to end, it is irrational.',
        why: { ar: 'ملاحظة عددية وليست برهاناً (وبعض النسبيات لها كسور عشرية دورية).', en: 'A numeric observation, not a proof (rationals can have infinite decimals too).' } },
      { ar: 'نفرض أن $\\sqrt2$ عدد غير نسبي.', en: 'Suppose $\\sqrt2$ is irrational.',
        why: { ar: 'الفرض الخاطئ: يجب أن نفرض نقيض المطلوب أي أنه نسبي.', en: 'Wrong assumption: we must assume the negation, i.e. that it is rational.' } },
    ],
  },
  {
    id: 'induction', method: { ar: 'استقراء رياضي', en: 'Mathematical induction' },
    claim: { ar: '$1+2+\\cdots+n=\\frac{n(n+1)}{2}$ لكل $n\\ge1$.', en: '$1+2+\\cdots+n=\\frac{n(n+1)}{2}$ for all $n\\ge1$.' },
    steps: [
      { ar: 'الأساس: من أجل $n=1$ الطرفان يساويان $1$.', en: 'Base case: for $n=1$ both sides equal $1$.' },
      { ar: 'الفرض: نفرض صحتها من أجل $n=k$: $1+\\cdots+k=\\frac{k(k+1)}{2}$.', en: 'Hypothesis: assume it holds for $n=k$: $1+\\cdots+k=\\frac{k(k+1)}{2}$.' },
      { ar: 'الخطوة: $1+\\cdots+k+(k+1)=\\frac{k(k+1)}{2}+(k+1)=\\frac{(k+1)(k+2)}{2}$.', en: 'Step: $1+\\cdots+k+(k+1)=\\frac{k(k+1)}{2}+(k+1)=\\frac{(k+1)(k+2)}{2}$.' },
      { ar: 'هذه هي العلاقة من أجل $n=k+1$؛ فهي صحيحة لكل $n\\ge1$ بالاستقراء. ∎', en: 'This is the statement for $n=k+1$; by induction it holds for all $n\\ge1$. ∎' },
    ],
    distractors: [
      { ar: 'نتحقق من $n=2,3,4$ فقط ونستنتج صحتها لكل $n$.', en: 'Check $n=2,3,4$ only and conclude it holds for all $n$.',
        why: { ar: 'التحقق من حالات لا يغني عن خطوة الاستقراء.', en: 'Checking cases is not a substitute for the inductive step.' } },
      { ar: 'نفرض صحتها لكل $n$ ثم نثبتها.', en: 'Assume it holds for every $n$, then prove it.',
        why: { ar: 'مصادرة على المطلوب (استدلال دائري).', en: 'Circular reasoning (begging the question).' } },
    ],
  },
  {
    id: 'odd-product', method: { ar: 'إثبات مباشر', en: 'Direct proof' },
    claim: { ar: 'جداء عددين فرديين هو عدد فردي.', en: 'The product of two odd integers is odd.' },
    steps: [
      { ar: 'ليكن $a=2k+1$ و $b=2m+1$ حيث $k,m$ صحيحان.', en: 'Let $a=2k+1$ and $b=2m+1$ with $k,m$ integers.' },
      { ar: 'إذن $ab=4km+2k+2m+1$.', en: 'Then $ab=4km+2k+2m+1$.' },
      { ar: 'أي $ab=2(2km+k+m)+1$.', en: 'That is $ab=2(2km+k+m)+1$.' },
      { ar: 'وبما أن $2km+k+m$ صحيح، فإن $ab$ فردي. ∎', en: 'Since $2km+k+m$ is an integer, $ab$ is odd. ∎' },
    ],
    distractors: [
      { ar: 'لأن $3\\cdot5=15$ فردي، فالقضية صحيحة.', en: 'Since $3\\cdot5=15$ is odd, the claim holds.', why: { ar: 'مثال واحد ليس برهاناً.', en: 'One example is not a proof.' } },
      { ar: 'إذن $ab=(2k)(2m)+1=4km+1$.', en: 'So $ab=(2k)(2m)+1=4km+1$.', why: { ar: 'خطأ: $(2k+1)(2m+1)$ ليس $(2k)(2m)+1$.', en: 'Wrong: $(2k+1)(2m+1)$ is not $(2k)(2m)+1$.' } },
    ],
  },
  {
    id: 'divides-trans', method: { ar: 'إثبات مباشر', en: 'Direct proof' },
    claim: { ar: 'إذا كان $a\\mid b$ و $b\\mid c$ فإن $a\\mid c$.', en: 'If $a\\mid b$ and $b\\mid c$ then $a\\mid c$.' },
    steps: [
      { ar: 'من $a\\mid b$: يوجد صحيح $k$ بحيث $b=ak$.', en: 'From $a\\mid b$: there is an integer $k$ with $b=ak$.' },
      { ar: 'ومن $b\\mid c$: يوجد صحيح $m$ بحيث $c=bm$.', en: 'From $b\\mid c$: there is an integer $m$ with $c=bm$.' },
      { ar: 'بالتعويض: $c=(ak)m=a(km)$.', en: 'Substituting: $c=(ak)m=a(km)$.' },
      { ar: 'وبما أن $km$ صحيح، فإن $a\\mid c$. ∎', en: 'Since $km$ is an integer, $a\\mid c$. ∎' },
    ],
    distractors: [
      { ar: 'بالتعويض: $c=ak+bm$.', en: 'Substituting: $c=ak+bm$.', why: { ar: 'جمع بدل الضرب.', en: 'A sum where a product is needed.' } },
      { ar: 'خذ $a=2,b=4,c=8$: القسمة صحيحة.', en: 'Take $a=2,b=4,c=8$: it works.', why: { ar: 'مثال لا يغني عن برهان عام.', en: 'An example is not a general proof.' } },
    ],
  },
  {
    id: 'sum-bound', method: { ar: 'إثبات بالعكس الإيجابي', en: 'Proof by contrapositive' },
    claim: { ar: 'إذا كان $a+b\\ge100$ ($a,b$ صحيحان) فإن $a\\ge50$ أو $b\\ge50$.', en: 'If $a+b\\ge100$ ($a,b$ integers) then $a\\ge50$ or $b\\ge50$.' },
    steps: [
      { ar: 'العكس الإيجابي: إذا كان $a<50$ و $b<50$ فإن $a+b<100$.', en: 'Contrapositive: if $a<50$ and $b<50$ then $a+b<100$.' },
      { ar: 'بما أنهما صحيحان فإن $a\\le49$ و $b\\le49$.', en: 'Being integers, $a\\le49$ and $b\\le49$.' },
      { ar: 'بالجمع: $a+b\\le98<100$. ∎', en: 'Adding: $a+b\\le98<100$. ∎' },
    ],
    distractors: [
      { ar: 'نفرض $a<50$ أو $b<50$ فإن $a+b<100$.', en: 'Assume $a<50$ or $b<50$; then $a+b<100$.', why: { ar: 'نفي «أو» هو «و» وليس «أو» (دي مورغان).', en: 'The negation of "or" is "and", not "or" (De Morgan).' } },
      { ar: 'نفرض $a+b<100$ فنثبت $a<50$.', en: 'Assume $a+b<100$ and prove $a<50$.', why: { ar: 'هذا يثبت القضية الخطأ (نفي المقدم فقط).', en: 'That proves the wrong statement (only the antecedent negated).' } },
    ],
  },
  {
    id: 'euclid', method: { ar: 'إثبات بالتناقض', en: 'Proof by contradiction' },
    claim: { ar: 'يوجد عدد لانهائي من الأعداد الأولية.', en: 'There are infinitely many primes.' },
    steps: [
      { ar: 'نفرض أن الأولية منتهية: $p_1,\\dots,p_n$ هي كلها.', en: 'Suppose the primes are finite: $p_1,\\dots,p_n$ are all of them.' },
      { ar: 'ليكن $N=p_1p_2\\cdots p_n+1>1$؛ له قاسم أولي $q$.', en: 'Let $N=p_1p_2\\cdots p_n+1>1$; it has a prime divisor $q$.' },
      { ar: 'إذن $q=p_i$ لمعيّن $i$، فيقسم $q$ الجداء $p_1\\cdots p_n$.', en: 'So $q=p_i$ for some $i$, hence $q$ divides $p_1\\cdots p_n$.' },
      { ar: 'فيقسم $q$ الفرق $N-p_1\\cdots p_n=1$، وهذا مستحيل. ∎', en: 'Then $q$ divides $N-p_1\\cdots p_n=1$, impossible. ∎' },
    ],
    distractors: [
      { ar: 'ليكن $N=p_1\\cdots p_n+1$؛ إذن $N$ أولي فننتهي.', en: 'Let $N=p_1\\cdots p_n+1$; so $N$ is prime and we are done.', why: { ar: 'خطأ شائع: $N$ قد يكون مركباً (مثلاً $2\\cdot3\\cdot5\\cdot7\\cdot11\\cdot13+1=30031=59\\cdot509$).', en: 'A classic error: $N$ may be composite (e.g. $2\\cdot3\\cdot5\\cdot7\\cdot11\\cdot13+1=30031=59\\cdot509$).' } },
      { ar: 'نتحقق من الأعداد الأولية حتى المليون ونلاحظ أنها لا تنتهي.', en: 'Check the primes up to one million and note they keep coming.', why: { ar: 'التحقق الحاسوبي لا يثبت اللانهاية.', en: 'Computation cannot prove infinity.' } },
    ],
  },
  {
    id: 'no-smallest', method: { ar: 'إثبات بالتناقض', en: 'Proof by contradiction' },
    claim: { ar: 'لا يوجد أصغر عدد نسبي موجب.', en: 'There is no smallest positive rational number.' },
    steps: [
      { ar: 'نفرض أن $r$ هو أصغر عدد نسبي موجب.', en: 'Suppose $r$ is the smallest positive rational.' },
      { ar: 'العدد $r/2$ نسبي وموجب أيضاً.', en: 'The number $r/2$ is also rational and positive.' },
      { ar: 'لكن $r/2<r$، فهو أصغر من $r$ وهذا تناقض. ∎', en: 'But $r/2<r$, so it is smaller than $r$: a contradiction. ∎' },
    ],
    distractors: [
      { ar: 'نفرض أن $r$ هو أكبر عدد نسبي موجب.', en: 'Suppose $r$ is the largest positive rational.', why: { ar: 'فرض خاطئ: المطلوب نفي وجود الأصغر.', en: 'Wrong assumption: we must negate "no smallest".' } },
    ],
  },
  {
    id: 'induction-2n', method: { ar: 'استقراء رياضي', en: 'Mathematical induction' },
    claim: { ar: '$2^n>n$ لكل $n\\ge1$.', en: '$2^n>n$ for all $n\\ge1$.' },
    steps: [
      { ar: 'الأساس: $n=1$: $2^1=2>1$.', en: 'Base: $n=1$: $2^1=2>1$.' },
      { ar: 'الفرض: $2^k>k$ لعدد $k\\ge1$.', en: 'Hypothesis: $2^k>k$ for some $k\\ge1$.' },
      { ar: 'الخطوة: $2^{k+1}=2\\cdot2^k>2k$.', en: 'Step: $2^{k+1}=2\\cdot2^k>2k$.' },
      { ar: 'ولأن $k\\ge1$ فإن $2k\\ge k+1$، إذن $2^{k+1}>k+1$. ∎', en: 'Since $k\\ge1$, $2k\\ge k+1$, so $2^{k+1}>k+1$. ∎' },
    ],
    distractors: [
      { ar: 'الخطوة: $2^{k+1}=2^k+1>k+1$.', en: 'Step: $2^{k+1}=2^k+1>k+1$.', why: { ar: '$2^{k+1}=2\\cdot2^k$ وليس $2^k+1$.', en: '$2^{k+1}=2\\cdot2^k$, not $2^k+1$.' } },
      { ar: 'نتحقق لـ $n=1,2,3$ ونعمّم.', en: 'Check $n=1,2,3$ and generalise.', why: { ar: 'لا بد من خطوة الاستقراء.', en: 'The inductive step is required.' } },
    ],
  },
  {
    id: 'induction-odd', method: { ar: 'استقراء رياضي', en: 'Mathematical induction' },
    claim: { ar: '$1+3+5+\\cdots+(2n-1)=n^2$.', en: '$1+3+5+\\cdots+(2n-1)=n^2$.' },
    steps: [
      { ar: 'الأساس: $n=1$: الطرفان يساويان $1$.', en: 'Base: $n=1$: both sides equal $1$.' },
      { ar: 'الفرض: $1+3+\\cdots+(2k-1)=k^2$.', en: 'Hypothesis: $1+3+\\cdots+(2k-1)=k^2$.' },
      { ar: 'الخطوة: نضيف $2k+1$: $k^2+(2k+1)=(k+1)^2$.', en: 'Step: add $2k+1$: $k^2+(2k+1)=(k+1)^2$.' },
      { ar: 'فالعلاقة صحيحة من أجل $n=k+1$ وبالتالي لكل $n$. ∎', en: 'So it holds for $n=k+1$, hence for all $n$. ∎' },
    ],
    distractors: [
      { ar: 'الخطوة: نضيف $2k-1$: $k^2+(2k-1)=(k+1)^2$.', en: 'Step: add $2k-1$: $k^2+(2k-1)=(k+1)^2$.', why: { ar: 'الحد التالي هو $2(k+1)-1=2k+1$.', en: 'The next term is $2(k+1)-1=2k+1$.' } },
    ],
  },
  {
    id: 'strong-induction', method: { ar: 'استقراء قوي', en: 'Strong induction' },
    claim: { ar: 'كل عدد صحيح $n\\ge2$ هو جداء أعداد أولية.', en: 'Every integer $n\\ge2$ is a product of primes.' },
    steps: [
      { ar: 'الأساس: $n=2$ أولي، فهو جداء حدٍّ واحد.', en: 'Base: $n=2$ is prime, a product of one prime.' },
      { ar: 'الفرض القوي: كل $m$ مع $2\\le m<n$ هو جداء أوليات.', en: 'Strong hypothesis: every $m$ with $2\\le m<n$ is a product of primes.' },
      { ar: 'إن كان $n$ أولياً انتهينا؛ وإلا $n=ab$ مع $2\\le a,b<n$.', en: 'If $n$ is prime we are done; otherwise $n=ab$ with $2\\le a,b<n$.' },
      { ar: 'بالفرض $a$ و $b$ جداءا أوليات، فكذلك $n=ab$. ∎', en: 'By hypothesis $a$ and $b$ are products of primes, hence so is $n=ab$. ∎' },
    ],
    distractors: [
      { ar: 'نفرض صحتها لـ $n-1$ فقط ونستنتج لـ $n$.', en: 'Assume it for $n-1$ only and deduce it for $n$.', why: { ar: 'العاملان $a,b$ قد لا يساويان $n-1$: نحتاج الفرض القوي.', en: 'The factors $a,b$ need not equal $n-1$: the strong hypothesis is required.' } },
    ],
  },
  {
    id: 'cases', method: { ar: 'إثبات بالحالات', en: 'Proof by cases' },
    claim: { ar: '$n^2+n$ عدد زوجي لكل عدد صحيح $n$.', en: '$n^2+n$ is even for every integer $n$.' },
    steps: [
      { ar: 'نكتب $n^2+n=n(n+1)$ ونميّز حالتين.', en: 'Write $n^2+n=n(n+1)$ and split into two cases.' },
      { ar: 'الحالة 1: $n$ زوجي، $n=2k$ فيكون $n(n+1)=2\\,k(2k+1)$ زوجياً.', en: 'Case 1: $n$ even, $n=2k$: $n(n+1)=2\\,k(2k+1)$ is even.' },
      { ar: 'الحالة 2: $n$ فردي فـ $n+1$ زوجي، أي $n+1=2m$ فيكون $n(n+1)=2nm$ زوجياً.', en: 'Case 2: $n$ odd so $n+1$ is even, $n+1=2m$: $n(n+1)=2nm$ is even.' },
      { ar: 'الحالتان تستنفدان كل الأعداد الصحيحة. ∎', en: 'The two cases exhaust all integers. ∎' },
    ],
    distractors: [
      { ar: 'نجرب $n=1,2,3$ فنجدها زوجية.', en: 'Try $n=1,2,3$ and find them even.', why: { ar: 'حالات خاصة لا تغطي كل الأعداد.', en: 'Special cases do not cover all integers.' } },
    ],
  },
  {
    id: 'counterexample', method: { ar: 'مثال مضاد (نفي عبارة كلية)', en: 'Counterexample (refuting a ∀ claim)' },
    claim: { ar: 'العبارة «لكل حقيقي $x$: $x^2>x$» خاطئة.', en: 'The statement "for every real $x$: $x^2>x$" is false.' },
    steps: [
      { ar: 'نفي $\\forall x\\,(x^2>x)$ هو $\\exists x\\,(x^2\\le x)$؛ يكفي مثال واحد.', en: 'The negation of $\\forall x\\,(x^2>x)$ is $\\exists x\\,(x^2\\le x)$; one example suffices.' },
      { ar: 'نأخذ $x=\\tfrac12$.', en: 'Take $x=\\tfrac12$.' },
      { ar: 'عندئذٍ $x^2=\\tfrac14\\le\\tfrac12=x$. ∎', en: 'Then $x^2=\\tfrac14\\le\\tfrac12=x$. ∎' },
    ],
    distractors: [
      { ar: 'نأخذ $x=2$: $4>2$ فالعبارة خاطئة.', en: 'Take $x=2$: $4>2$, so the statement is false.', why: { ar: 'هذا مثال مؤيد لا مضاد.', en: 'That is a confirming example, not a counterexample.' } },
      { ar: 'جرّبنا خمس قيم صحت فيها العبارة فهي صحيحة.', en: 'Five tried values satisfy it, so it is true.', why: { ar: 'الأمثلة المؤيدة لا تثبت عبارة كلية.', en: 'Confirming examples never prove a universal claim.' } },
    ],
  },
];

/** Deterministic shuffle (seeded) so tests and screenshots are reproducible. */
export function shuffle(arr, seed = 1) {
  const a = arr.slice();
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pool = steps + distractors, each tagged with its role; `next` is the index of the expected step. */
export function makePool(proof, seed = 1) {
  const items = [
    ...proof.steps.map((s, i) => ({ id: `s${i}`, order: i, text: s })),
    ...proof.distractors.map((d, i) => ({ id: `d${i}`, order: -1, text: d, why: d.why })),
  ];
  return shuffle(items, seed);
}

export function checkChoice(item, nextIndex) {
  if (item.order === nextIndex) return { ok: true };
  if (item.order === -1) return { ok: false, kind: 'distractor', why: item.why };
  return { ok: false, kind: item.order > nextIndex ? 'too-early' : 'repeated' };
}
