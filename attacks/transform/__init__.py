from .dct_coefficient_analysis import run as dct_attack
from .jpeg_block_artifact_analysis import run as jpeg_block_attack
from .quantization_table_analysis import run as quantization_attack
from .frequency_domain_statistical import run as frequency_stat_attack
from .wavelet_coefficient_analysis import run as wavelet_attack

TRANSFORM_ATTACKS = [
    ("DCT Coefficient Analysis", dct_attack),
    ("JPEG Block Artifact Analysis", jpeg_block_attack),
    ("Quantization Table Analysis", quantization_attack),
    ("Frequency Domain Statistical Analysis", frequency_stat_attack),
    ("Wavelet Coefficient Analysis", wavelet_attack),
]
