"""Indian rupee formatting: 1499 -> ₹1,499 and 200000 -> ₹2,00,000."""


def group_indian(n: int) -> str:
    sign = "-" if n < 0 else ""
    digits = str(abs(n))
    if len(digits) <= 3:
        return sign + digits
    head, tail = digits[:-3], digits[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return sign + ",".join(parts) + "," + tail


def rupees(n: int) -> str:
    return f"₹{group_indian(n)}"
