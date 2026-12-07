from typing import Optional
from pydantic import BaseModel, Field, create_model
from ml.features import FEATURES

_fields = {k: (float, Field(default=float(v[3]), ge=-1000, le=1000)) for k, v in FEATURES.items()}
StudentFeatures = create_model("StudentFeatures", **_fields)


class FeedbackIn(BaseModel):
    prediction_id: str
    actual: int = Field(ge=0, le=1, description="1 = student really was at risk")
