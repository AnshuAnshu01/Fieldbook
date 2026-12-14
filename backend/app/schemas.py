from pydantic import BaseModel, ConfigDict, Field

class Inputs(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

class CropInput(Inputs):
    n: float = Field(ge=0)
    p: float = Field(ge=0)
    k: float = Field(ge=0)
    temperature: float
    humidity: float = Field(ge=0, le=100)
    ph: float = Field(ge=0, le=14)
    rainfall: float = Field(ge=0)

class YieldInput(Inputs):
    year: int = Field(ge=1900, le=2100)
    area: float = Field(gt=0)
    annual_rainfall: float = Field(ge=0)
    fertilizer: float = Field(ge=0)
    pesticide: float = Field(ge=0)
    state: str
    crop: str
    season: str

class RegionalCropInput(Inputs):
    """Categorical inputs required by the KNN regional crop recommendation model."""
    state: str = Field(min_length=1)
    district: str = Field(min_length=1)
    soil_type: str = Field(min_length=1)
    season: str = Field(min_length=1)
