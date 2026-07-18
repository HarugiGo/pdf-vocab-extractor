# 生成一篇模拟"国际关系"文献的 PDF,用于端到端测试。
# 特意混入:IR 专业术语(hegemony, sovereignty, multilateral)、
# 常见词(the, and, state)、专有名词(NATO, Kissinger, Beijing)、
# 各种词形(negotiate/negotiating/negotiated),
# 以便验证筛词、词形归并、专有名词过滤是否奏效。
from fpdf import FPDF

TEXT = """International Relations Theory and the Contemporary World Order

The concept of hegemony has long occupied a central position in the study of
international relations. Realist scholars, following the tradition of Morgenthau
and later Kenneth Waltz, argue that the anarchic structure of the international
system compels states to pursue power and security above all other considerations.
Sovereignty, in this framework, is not merely a legal principle but the constitutive
foundation of the Westphalian order.

Liberal institutionalists offer a contrasting interpretation. They contend that
multilateral institutions such as the United Nations, NATO, and the World Trade
Organization mitigate anarchy by facilitating cooperation and reducing transaction
costs. When states negotiate, negotiating in good faith, they gradually construct
durable regimes. Having negotiated numerous agreements, great powers develop
reciprocal expectations that constrain unilateral behaviour.

Constructivist theorists, notably Alexander Wendt, emphasize that anarchy is what
states make of it. Identities and norms, they insist, are socially constructed rather
than materially given. The diplomatic recognition extended by Beijing, Washington,
and Moscow reflects intersubjective understandings as much as material capabilities.

Hegemonic stability theory posits that a preponderant power underwrites the provision
of global public goods. Yet the relative decline of any hegemon inevitably generates
contestation. Kissinger observed that legitimacy, not merely coercion, sustains a
durable equilibrium among the great powers. The proliferation of nuclear armaments
further complicates deterrence calculations and exacerbates the security dilemma.

Contemporary debates increasingly foreground interdependence, globalization, and the
diffusion of authority to transnational actors. Non-governmental organizations,
multinational corporations, and supranational bodies challenge the primacy of the
territorial state. Whether these developments herald a fundamental transformation of
world politics, or merely a reconfiguration of enduring power asymmetries, remains
contested among scholars.
"""

pdf = FPDF()
pdf.add_page()
pdf.set_font("Helvetica", size=11)
pdf.set_margins(20, 20, 20)
for para in TEXT.strip().split("\n\n"):
    pdf.multi_cell(0, 6, para.replace("\n", " "))
    pdf.ln(3)
pdf.output("test/ir-sample.pdf")
print("wrote test/ir-sample.pdf")
